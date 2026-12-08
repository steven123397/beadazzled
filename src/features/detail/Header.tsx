import { useState } from 'react';

import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import type { Issue } from '@/bindings/bd';
import { copyText } from '@/lib/clipboard';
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

/** Priority pills step down from danger (P0) through warning/accent to neutral. */
function priorityVariant(priority: number): BadgeVariant {
  if (priority === 0) {
    return 'danger';
  }
  if (priority === 1) {
    return 'warning';
  }
  if (priority === 2) {
    return 'accent';
  }
  return 'neutral';
}

/**
 * Page chrome pinned to the top-left of the content panel. It spans the full
 * panel so the back control never drifts with the centred article below.
 */
export function DetailToolbar({ issue, onBack }: { issue: Issue; onBack: () => void }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const copyId = () => {
    void copyText(issue.id).then((result) => setCopied(result === 'copied'));
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <Button variant="ghost" aria-label={t('detail.back')} onClick={onBack}>
        ← {t('detail.back')}
      </Button>
      <span className="font-mono">{issue.id}</span>
      {/* IconButton is square; the copied confirmation needs its natural width. */}
      <IconButton
        label={t('detail.copyId')}
        onClick={copyId}
        style={{ width: 'auto', paddingInline: '6px' }}
      >
        {copied ? t('clipboard.copied') : '#'}
      </IconButton>
      <span className="ml-auto flex items-center gap-2">
        <Badge pill variant={STATUS_VARIANTS[issue.status] ?? 'neutral'}>
          {statusText(issue.status, t)}
        </Badge>
        <Badge pill variant={priorityVariant(issue.priority)}>
          P{issue.priority}
        </Badge>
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
      <h1 className="text-[20px] font-medium leading-[1.2]">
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
