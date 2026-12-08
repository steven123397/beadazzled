import type { ReactElement } from 'react';

import { Tooltip as ArcTooltip } from '@/components/arc/tooltip/tooltip';
import { cn } from '@/lib/utils';

export type TooltipProps = {
  label: string;
  /** Where the bubble sits relative to the trigger. */
  side?: 'bottom' | 'right';
  /**
   * Kept for API compatibility. Arc opens after its own 250ms delay (and
   * instantly within the skip window after another tooltip), so a custom
   * delay is no longer honoured.
   */
  delayMs?: number;
  /** Applied to the wrapper; use `block w-full` for full-width children. */
  className?: string;
  children: ReactElement<{ 'aria-describedby'?: string }>;
};

/** A hover/focus hint rendered by Arc's Tooltip (Radix-backed, portal, collision-aware). */
export function Tooltip({ label, side = 'bottom', className, children }: TooltipProps) {
  return (
    <span className={cn('relative inline-flex', className)}>
      <ArcTooltip content={label} side={side}>
        {children}
      </ArcTooltip>
    </span>
  );
}
