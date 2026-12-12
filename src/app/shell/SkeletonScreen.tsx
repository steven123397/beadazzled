import { Skeleton } from '@/components/arc/skeleton/skeleton';
import { useI18n } from '@/lib/i18n/I18nProvider';

/** Busy placeholder for work that is loading; never an empty list or a blank pane. */
export function SkeletonScreen({ label }: { label?: string }) {
  const { t } = useI18n();
  const resolved = label ?? t('status.loadingWorkspace');

  return (
    <div role="status" aria-busy="true" aria-label={resolved} className="space-y-3 p-6">
      {/* Each Arc Skeleton carries its own status role, so the slots are
          aria-hidden and the wrapper above stays the single live region that
          owns the label (the same pattern as the list loading rows). The
          slot boxes keep the title-bar and row layout the hand-rolled
          blocks used to paint. */}
      <div aria-hidden="true" className="flex h-5 w-40 items-center">
        <Skeleton lines={1} label={resolved} className="w-full" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="flex h-9 items-center rounded-[var(--radius-control)] bg-muted/30 px-3"
          >
            <Skeleton lines={1} label={resolved} className="w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
