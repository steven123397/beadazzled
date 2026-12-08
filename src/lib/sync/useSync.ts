import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import type { Issue, JournalRecord, SyncState } from '@/bindings/bd';
import { internalError, isBridgeError } from '@/lib/errors';

import { syncApi, type SyncApi, type SyncCursor, type SyncSnapshot } from './api';
import { createTicketStore, type TicketStore } from './store';

const LOADING: SyncState = { kind: 'loading', step: 'export' };

/** Minimum gap between entering a degraded state / last retry and a focus retry. */
const FOCUS_REFRESH_MIN_INTERVAL_MS = 60_000;

export type UseSyncOptions = {
  /** The workspace path the route is showing; `null` stops the worker. */
  workspace: string | null;
  /** bd must be ready before the worker can read anything. */
  ready: boolean;
  /** Disabled in unit tests and the browser e2e seam, which inject fixtures. */
  enabled?: boolean;
  api?: SyncApi;
  /** Clock for the focus-refresh interval; tests inject a controllable one. */
  now?: () => number;
};

export type SyncControl = {
  issues: readonly Issue[];
  state: SyncState;
  /** Highest journal seq applied to the store; 0 before the first snapshot. */
  lastSeq: number;
  refresh: () => void;
  /** The live store behind `issues`; writes wait on its echo cursor. */
  store: TicketStore;
};

/**
 * Owns the ticket store for the active workspace: subscribes to the Tauri sync
 * events, starts the backend worker after the listeners are in place, and
 * exposes the issues/state the shell renders.
 */
export function useSync({
  workspace,
  ready,
  enabled = true,
  api = syncApi,
  now = Date.now,
}: UseSyncOptions): SyncControl {
  const [store] = useState(createTicketStore);
  const [state, setState] = useState<SyncState>(LOADING);
  // Read at rejection time: a request from the previous workspace must not
  // paint its error over the current one.
  const activeWorkspace = useRef<string | null>(workspace);
  const nowRef = useRef(now);
  nowRef.current = now;
  const stateRef = useRef(state);
  const degradedSinceRef = useRef<number | null>(null);
  const lastAttemptRef = useRef<number | null>(null);
  const ticketState = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  const issues = useMemo(() => Object.values(ticketState.issues), [ticketState]);

  useEffect(() => {
    activeWorkspace.current = workspace;
  }, [workspace]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    if (workspace === null || !ready) {
      store.applySnapshot([], 0);
      setState(LOADING);
      void api.stop().catch(() => undefined);
      return undefined;
    }

    let cancelled = false;
    const unlisten: Array<() => void> = [];
    store.applySnapshot([], 0);
    setState(LOADING);

    void (async () => {
      const unsubscribers = await Promise.all([
        api.listen<SyncSnapshot>('snapshot', (payload) => {
          if (!cancelled) {
            store.applySnapshot(payload.issues, payload.since);
          }
        }),
        api.listen<JournalRecord[]>('records', (records) => {
          if (cancelled) {
            return;
          }
          const report = store.applyRecords(records);
          if (report.needsBaseline) {
            void api.refresh(workspace).catch((error) => {
              if (!cancelled) {
                setState(unavailable(error));
              }
            });
          }
        }),
        api.listen<SyncState>('state', (next) => {
          if (!cancelled) {
            setState(next);
          }
        }),
        api.listen<SyncCursor>('cursor', (payload) => {
          if (!cancelled) {
            store.resetCursor(payload.since);
          }
        }),
      ]);

      if (cancelled) {
        unsubscribers.forEach((unsubscribe) => unsubscribe());
        return;
      }
      unlisten.push(...unsubscribers);

      try {
        await api.start(workspace);
      } catch (error) {
        if (!cancelled) {
          setState(unavailable(error));
        }
      }
    })().catch((error) => {
      if (!cancelled) {
        setState(unavailable(error));
      }
    });

    return () => {
      cancelled = true;
      unlisten.forEach((unsubscribe) => unsubscribe());
      void api.stop().catch(() => undefined);
    };
  }, [api, enabled, ready, store, workspace]);

  const refresh = useCallback(() => {
    if (!enabled || workspace === null || !ready) {
      return;
    }
    lastAttemptRef.current = nowRef.current();
    void api.refresh(workspace).catch((error) => {
      if (activeWorkspace.current === workspace) {
        setState(unavailable(error));
      }
    });
  }, [api, enabled, ready, workspace]);

  // Focus auto-refresh (SPEC-sync degraded semantics): while degraded, one
  // retry of the same refresh path the manual button uses, no sooner than
  // 60s after entering the degraded state or after the previous attempt.
  // Leaving the degraded state resets the clock for the next episode.
  useEffect(() => {
    stateRef.current = state;
    if (isFocusRefreshable(state)) {
      if (degradedSinceRef.current === null) {
        degradedSinceRef.current = nowRef.current();
      }
    } else {
      degradedSinceRef.current = null;
      lastAttemptRef.current = null;
    }
  }, [state]);

  const refreshOnFocus = useCallback(() => {
    if (!isFocusRefreshable(stateRef.current)) {
      return;
    }
    const anchor = lastAttemptRef.current ?? degradedSinceRef.current;
    if (anchor === null) {
      return;
    }
    const attemptedAt = nowRef.current();
    if (attemptedAt - anchor < FOCUS_REFRESH_MIN_INTERVAL_MS) {
      return;
    }
    lastAttemptRef.current = attemptedAt;
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!enabled || workspace === null || !ready) {
      return undefined;
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshOnFocus();
      }
    };
    window.addEventListener('focus', refreshOnFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('focus', refreshOnFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled, ready, refreshOnFocus, workspace]);

  return { issues, state, lastSeq: ticketState.lastSeq, refresh, store };
}

/**
 * States that earn a focus retry: bd-unavailable, plus an unrecovered
 * journal truncation. journal-disabled is deliberately excluded: it is not
 * a failure a retry can clear, and writes already refresh after saving.
 * A recovered truncation is history, not a degraded state.
 */
function isFocusRefreshable(state: SyncState): boolean {
  return (
    state.kind === 'bd-unavailable' || (state.kind === 'journal-truncated' && !state.recovered)
  );
}

function unavailable(error: unknown): SyncState {
  if (isBridgeError(error)) {
    return {
      kind: 'bd-unavailable',
      error: {
        code: error.code,
        message: error.message,
        ...(error.detail === undefined ? {} : { detail: error.detail }),
      },
    };
  }
  return {
    kind: 'bd-unavailable',
    error: internalError(error),
  };
}
