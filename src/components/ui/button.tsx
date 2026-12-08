import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';

import { Button as ArcButton } from '@/components/arc/button/button';
import { cn } from '@/lib/utils';

import styles from './button.module.css';

/**
 * The single button surface. Colours and heights come from tokens, so a screen
 * picks a variant instead of hand-writing Tailwind for every control.
 */
export const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 active:bg-primary/80',
        secondary:
          'border border-border bg-raised text-foreground shadow-xs hover:bg-hover active:bg-selected',
        ghost: 'text-foreground hover:bg-hover active:bg-selected',
        subtle: 'bg-muted text-foreground hover:bg-hover active:bg-selected',
        danger:
          'bg-destructive text-white shadow-xs hover:bg-destructive/90 active:bg-destructive/80',
        link: 'text-primary-text underline-offset-4 hover:underline',
      },
      size: {
        xs: 'h-control-xs px-1.5 text-2xs',
        sm: 'h-control-sm px-2 text-xs',
        md: 'h-control-md px-2.5 text-sm',
        icon: 'size-control-sm p-0',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'sm' },
  }
);

export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

/**
 * The single button surface, rendered by Arc's Button (press/spring motion
 * included) with the app's brand fills layered on top. Variant and size names
 * are the app's own; xs and icon sizes have no Arc equivalent and are pinned
 * to the control tokens locally. `buttonVariants` above stays the exported
 * class contract for callers that compose their own button-like elements.
 */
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
