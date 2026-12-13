import { Check, Copy } from 'lucide-react';

import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import type { Issue } from '@/bindings/bd';
import { CopyNotice, useCopy } from '@/components/ui/copy-notice';
import { PriorityBadge } from '@/components/ui/priority-badge';
import { useI18n } from '@/lib/i18n/I18nProvider';

import { statusText } from '@/lib/status';

/** Soft per-status tints, mirroring the status glyph tones in the rail. */
const STATUS_VARIANTS: Record<string, BadgeVariant> = {
  open: 'neutral',
  in_progress: 'warning',
  blocked: 'danger',
  deferred: 'accent',
  closed: 'success',
  pinned: 'accent',
  hooked: 'accent',
};

/**
 * Page chrome pinned to the top-left of the content panel. It spans the full
 * panel so the back control never drifts with the centred article below.
 */
export function DetailToolbar({ issue, onBack }: { issue: Issue; onBack: () => void }) {
  const { t } = useI18n();
  const { copy, copyResult } = useCopy({ timeoutMs: 1800 });
  const CopyGlyph = copyResult === 'copied' ? Check : Copy;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <Button variant="ghost" aria-label={t('detail.back')} onClick={onBack}>
        ← {t('detail.back')}
      </Button>
      <span className="font-mono">{issue.id}</span>
      <IconButton label={t('detail.copyId')} onClick={() => void copy(issue.id)}>
        <CopyGlyph aria-hidden="true" className="size-3.5" />
      </IconButton>
      <CopyNotice variant="toast" result={copyResult} />
      <span className="ml-auto flex items-center gap-2">
        <Badge pill variant={STATUS_VARIANTS[issue.status] ?? 'neutral'}>
          {statusText(issue.status, t)}
        </Badge>
        <PriorityBadge priority={issue.priority} />
        <span>{issue.issue_type}</span>
      </span>
    </div>
  );
}

export function Header({
  issue,
  onEditTitle,
  hideTitle = false,
}: {
  issue: Issue;
  onEditTitle?: () => void;
  hideTitle?: boolean;
}) {
  const { t } = useI18n();

  if (hideTitle) {
    return null;
  }

  return (
    <header>
      <h1 className="text-[20px] font-semibold leading-tight wrap-anywhere">
        {onEditTitle === undefined ? (
          issue.title
        ) : (
          <button
            type="button"
            onClick={onEditTitle}
            className="-mx-1 rounded-sm px-1 text-left transition-colors hover:bg-hover"
            title={t('detail.edit.edit')}
          >
            {issue.title}
          </button>
        )}
      </h1>
    </header>
  );
}
