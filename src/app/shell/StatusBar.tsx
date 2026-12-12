import { useI18n } from '@/lib/i18n/I18nProvider';
import { describeSyncState, syncToneClass } from '@/lib/sync/labels';

import { useSyncState, type SyncTone } from './SyncStatus';
import { activeWorkspace, useWorkspaceContext } from './WorkspaceProvider';

/** The sync segment's dot, in the same semantic tone as its label. */
const SYNC_DOT_CLASS: Record<SyncTone, string> = {
  neutral: 'bg-muted-foreground',
  positive: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-destructive',
};

export function StatusBar({
  lastRefreshAt,
  open,
  onOpen,
}: {
  lastRefreshAt: number;
  open: boolean;
  onOpen: () => void;
}) {
  const { t, language } = useI18n();
  const { snapshot, bd, error } = useWorkspaceContext();
  const sync = useSyncState();
  const { key, tone, vars } = describeSyncState(sync);
  const project = activeWorkspace(snapshot);
  const refreshed = new Intl.DateTimeFormat(language, { timeStyle: 'medium' }).format(
    new Date(lastRefreshAt)
  );

  return (
    <footer
      aria-label={t('shell.statusBar')}
      className="border-t border-border text-xs text-muted-foreground"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={t('status.openDiagnostics')}
        className="flex w-full cursor-pointer items-center gap-4 px-3 py-1 text-left transition-colors hover:bg-hover"
      >
        <span>
          {bd?.kind === 'ready'
            ? t('status.bdVersion', { version: bd.version })
            : t('status.bdUnknown')}
        </span>
        <span className="truncate">{project?.name ?? t('shell.workspace.none')}</span>
        <span className="truncate">{t('status.refreshed', { time: refreshed })}</span>
        <span className="min-w-0 flex-1 truncate text-destructive">{error ?? ''}</span>
        <span
          className={`inline-flex items-center gap-1.5 font-medium ${syncToneClass(tone)}`}
          role="status"
          aria-live="polite"
        >
          <span
            aria-hidden="true"
            className={`size-1.5 shrink-0 rounded-full ${SYNC_DOT_CLASS[tone]}`}
          />
          {t(key, vars)}
        </span>
      </button>
    </footer>
  );
}
