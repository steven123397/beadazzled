import { useEffect, useState, type KeyboardEvent } from 'react';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { RelativeTime } from '@/components/ui/relative-time';
import { Textarea } from '@/components/ui/input';
import type { Comment } from '@/bindings/bd';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { timeOrder } from '@/lib/time';

export type CommentsProps = {
  comments?: readonly Comment[];
  /** Omitted on the read-only page: no composer is rendered. */
  onSubmit?: (text: string) => Promise<boolean>;
  pending?: boolean;
  disabled?: boolean;
  error?: string | null;
  /** Reports whether the composer holds unsaved text. */
  onDirtyChange?: (dirty: boolean) => void;
};

export function Comments({
  comments,
  onSubmit,
  pending = false,
  disabled = false,
  error = null,
  onDirtyChange,
}: CommentsProps) {
  const { t, language } = useI18n();
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const ordered = [...(comments ?? [])].sort(
    (left, right) => timeOrder(left.created_at) - timeOrder(right.created_at)
  );
  const busy = pending || submitting;
  const canSubmit = !busy && !disabled && draft.trim() !== '';

  useEffect(() => {
    onDirtyChange?.(draft.trim() !== '');
  }, [draft, onDirtyChange]);

  const submit = () => {
    if (!canSubmit || onSubmit === undefined) {
      return;
    }
    const text = draft;
    setSubmitting(true);
    void onSubmit(text)
      .then((saved) => {
        if (saved) {
          setDraft('');
        }
      })
      .finally(() => setSubmitting(false));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <section aria-labelledby="detail-comments" className="mt-7 border-t border-border pt-5">
      <h2 id="detail-comments" className="text-sm font-medium text-muted-foreground">
        {t('detail.comments')}
        {ordered.length > 0 ? ` (${ordered.length})` : ''}
      </h2>
      {ordered.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{t('detail.comments.empty')}</p>
      ) : (
        <ol aria-label={t('detail.comments')} className="mt-3 divide-y divide-border-subtle">
          {ordered.map((comment) => (
            <li key={comment.id} className="flex gap-2.5 py-3 first:pt-0 last:pb-0">
              <Avatar name={comment.author} size="sm" className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{comment.author}</span>
                  <RelativeTime value={comment.created_at} language={language} />
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">{comment.text}</p>
              </div>
            </li>
          ))}
        </ol>
      )}

      {onSubmit === undefined ? null : (
        <div className="mt-4">
          {/* Arc's Textarea floor is 110px; the 3-row composer keeps its compact height. */}
          <Textarea
            id="detail-comment-input"
            aria-label={t('detail.comment.placeholder')}
            placeholder={t('detail.comment.placeholder')}
            value={draft}
            disabled={disabled || busy}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            rows={3}
            style={{ minHeight: '88px' }}
          />
          {error === null ? null : (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {error}
            </p>
          )}
          <Button variant="primary" onClick={submit} disabled={!canSubmit} className="mt-2">
            {t('detail.comment.submit')}
          </Button>
        </div>
      )}
    </section>
  );
}
