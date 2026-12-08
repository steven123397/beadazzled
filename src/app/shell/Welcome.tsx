import { FolderOpen } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import type { BdStatus, WorkspaceSnapshot } from '@/bindings/bd';
import { listPath } from '@/app/paths';
import { EmptyState } from '@/components/arc/empty-state/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n/I18nProvider';

import { SkeletonScreen } from './SkeletonScreen';
import { activeWorkspace, useWorkspaceContext } from './WorkspaceProvider';

type WelcomeReason = 'workspace-missing' | 'switch-failed';

/** Explains why the app cannot open a workspace, instead of showing a blank screen. */
export function Welcome() {
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const reason = welcomeReason(location.state);
  const { snapshot, bd, loading, error, reload, refreshBd, add, switchTo } = useWorkspaceContext();
  const [path, setPath] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading && snapshot === null) {
    return <SkeletonScreen />;
  }

  const project = activeWorkspace(snapshot);
  // A direct #/welcome with a ready workspace is a stale route, not a blocker.
  // Keep the reason/error path visible: a failed switch must not bounce the
  // user back into the old workspace.
  if (project !== null && reason === null && error === null) {
    return <Navigate to={listPath(project.projectId)} replace />;
  }

  const description = blockerReason(t, snapshot, bd, error, reason);

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 p-6">
      <div className="rounded-[var(--radius-panel)] border border-border bg-raised shadow-md">
        <EmptyState
          icon={<FolderOpen aria-hidden="true" className="size-6" />}
          title={t('welcome.title')}
          description={description}
          action={
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                void reload();
                void refreshBd();
              }}
            >
              {t('welcome.retry')}
            </Button>
          }
        />
      </div>

      <section
        aria-labelledby="welcome-workspace"
        className="space-y-3 rounded-[var(--radius-panel)] border border-border bg-raised p-5 shadow-md"
      >
        <h2 id="welcome-workspace" className="text-sm font-medium">
          {t('welcome.choose')}
        </h2>
        {bd !== null && bd.kind !== 'ready' ? (
          <p className="text-xs text-muted-foreground">{t('welcome.bdNotReady')}</p>
        ) : null}
        {bd?.kind === 'not-found' ? (
          <code className="block select-all rounded-[var(--radius-control)] border border-border bg-muted px-3 py-2 font-mono text-xs text-foreground">
            {t('welcome.installCommand')}
          </code>
        ) : null}
        {snapshot !== null && snapshot.missing.length > 0 ? (
          <p className="rounded-[var(--radius-control)] bg-[color-mix(in_oklab,var(--warning)_12%,transparent)] px-3 py-2 text-sm text-warning">
            {t('welcome.missingWorkspaces', { paths: snapshot.missing.join(', ') })}
          </p>
        ) : null}
        {snapshot?.corruptBackup !== null && snapshot?.corruptBackup !== undefined ? (
          <p className="rounded-[var(--radius-control)] bg-[color-mix(in_oklab,var(--warning)_12%,transparent)] px-3 py-2 text-sm text-warning">
            {t('welcome.corruptBackup', { path: snapshot.corruptBackup })}
          </p>
        ) : null}
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const candidate = path.trim();
            if (candidate === '' || busy || bd?.kind !== 'ready') {
              return;
            }
            setBusy(true);
            // The route still carries the reason that blocked the previous
            // attempt, so the automatic redirect below will not fire; leave
            // this screen explicitly once the workspace is open.
            void add(candidate).then((ok) => {
              setBusy(false);
              if (ok) {
                navigate('/', { replace: true });
              }
            });
          }}
        >
          <Input
            id="workspace-path"
            aria-label={t('welcome.pathPlaceholder')}
            value={path}
            onChange={(event) => setPath(event.target.value)}
            placeholder={t('welcome.pathPlaceholder')}
            spellCheck={false}
            controlSize="md"
            className="min-w-0 flex-1 font-mono text-xs"
          />
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={busy || path.trim() === '' || bd?.kind !== 'ready'}
          >
            {t('welcome.add')}
          </Button>
        </form>
        {snapshot !== null && snapshot.config.workspaces.length > 0 ? (
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              {t('welcome.recent')}
            </p>
            <ul className="space-y-1">
              {snapshot.config.workspaces.map((workspace) => {
                const gone = snapshot.missing.includes(workspace.path);
                return (
                  <li key={workspace.path}>
                    <button
                      type="button"
                      onClick={() => {
                        setBusy(true);
                        void switchTo(workspace.path).then((ok) => {
                          setBusy(false);
                          if (ok) {
                            navigate('/', { replace: true });
                          }
                        });
                      }}
                      disabled={busy || gone}
                      className="flex w-full items-baseline justify-between gap-3 rounded-[var(--radius-control)] border border-border px-3 py-2 text-left text-sm text-foreground transition-colors hover:border-border-strong hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                    >
                      <span>{workspace.name}</span>
                      <span className="truncate font-mono text-xs text-muted-foreground">
                        {gone ? t('shell.workspace.missing') : workspace.path}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </section>
    </div>
  );
}

type T = ReturnType<typeof useI18n>['t'];

function blockerReason(
  t: T,
  snapshot: WorkspaceSnapshot | null,
  bd: BdStatus | null,
  error: string | null,
  reason: WelcomeReason | null
): string {
  if (error !== null) {
    return error;
  }
  if (reason === 'workspace-missing') {
    return t('welcome.workspaceMissing');
  }
  if (reason === 'switch-failed') {
    return t('welcome.switchFailed');
  }
  if (bd === null) {
    return t('welcome.checking');
  }
  switch (bd.kind) {
    case 'ready':
      return activeWorkspace(snapshot) === null ? t('welcome.noWorkspace') : t('welcome.loading');
    case 'not-found':
      return t('welcome.bdMissing');
    case 'unsupported':
      return t('welcome.bdUnsupported', { found: bd.found, min: bd.min });
    case 'broken':
      return bd.error.message;
  }
}

function welcomeReason(state: unknown): WelcomeReason | null {
  if (typeof state !== 'object' || state === null) {
    return null;
  }
  const reason = (state as { reason?: unknown }).reason;
  return reason === 'workspace-missing' || reason === 'switch-failed' ? reason : null;
}
