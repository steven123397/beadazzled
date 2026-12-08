import type { ComponentProps } from 'react';

import { Badge as ArcBadge } from '@/components/arc/badge/badge';

export type BadgeVariant = 'neutral' | 'outline' | 'accent' | 'success' | 'warning' | 'danger';

/** Categorical colours from Arc's shared tone palette. */
export type BadgeColor = 'teal' | 'sky' | 'orchid' | 'violet' | 'rose' | 'amber';

const VARIANT_TONE: Record<
  BadgeVariant,
  { tone: 'neutral' | 'success' | 'info' | 'warning' | 'danger'; outline?: boolean }
> = {
  neutral: { tone: 'neutral' },
  outline: { tone: 'neutral', outline: true },
  accent: { tone: 'info' },
  success: { tone: 'success' },
  warning: { tone: 'warning' },
  danger: { tone: 'danger' },
};

export type BadgeProps = ComponentProps<'span'> & {
  variant?: BadgeVariant;
  /** Categorical colour (labels); overrides the status tone when set. */
  color?: BadgeColor;
  /** Fully rounded ends instead of the default small corners. */
  pill?: boolean;
};

export function Badge({ className, variant = 'neutral', color, pill, ...props }: BadgeProps) {
  const mapping = VARIANT_TONE[variant];
  return (
    <ArcBadge
      tone={mapping.tone}
      outline={mapping.outline}
      color={color}
      pill={pill}
      size="sm"
      className={className}
      {...props}
    />
  );
}
