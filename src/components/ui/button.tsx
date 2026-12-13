import type { ComponentProps } from 'react';

import arc from '@/components/arc/button/button.module.css';
import { Button as ArcButton } from '@/components/arc/button/button';
import { cn } from '@/lib/utils';

import styles from './button.module.css';

export type ButtonProps = ComponentProps<'button'> & {
  variant?: keyof typeof VARIANT_MAP;
  size?: 'xs' | 'sm' | 'md' | 'icon';
};

/** Arc owns interaction states. Only the app's extra tones and sizes need overrides. */
const VARIANT_MAP = {
  primary: 'primary',
  secondary: 'secondary',
  ghost: 'ghost',
  subtle: 'secondary',
  danger: 'danger',
  link: 'ghost',
} as const;

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  const resolvedVariant = variant ?? 'secondary';
  const toneClass =
    resolvedVariant === 'primary'
      ? styles.brandPrimary
      : resolvedVariant === 'danger'
        ? styles.dangerFill
        : resolvedVariant === 'subtle'
          ? styles.subtleFill
          : resolvedVariant === 'link'
            ? styles.linkStyle
            : undefined;
  const sizeClass = size === 'xs' ? styles.sizeXs : size === 'icon' ? styles.iconSquare : undefined;
  return (
    <ArcButton
      type={type}
      variant={VARIANT_MAP[resolvedVariant]}
      size={size === 'md' ? 'md' : 'sm'}
      className={cn(toneClass, sizeClass, className)}
      {...props}
    />
  );
}

/** Preserve native link semantics while sharing the secondary button surface. */
export function ButtonLink({ className, ...props }: ComponentProps<'a'>) {
  return <a className={cn(arc.button, arc.secondary, arc.sm, className)} {...props} />;
}
