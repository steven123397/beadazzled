import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { Button, type ButtonProps } from './button';
import styles from './button.module.css';

export type IconButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children' | 'aria-label'
> &
  Pick<ButtonProps, 'variant'> & {
    /** Required: an icon-only control has no visible text to name it. */
    label: string;
    size?: 'xs' | 'sm' | 'md';
    children: ReactNode;
  };

/** A square button that shows one icon; the label is its accessible name. */
export function IconButton({
  label,
  variant = 'ghost',
  size = 'sm',
  className,
  children,
  ...props
}: IconButtonProps) {
  return (
    <Button
      type="button"
      variant={variant}
      size="icon"
      aria-label={label}
      title={label}
      className={cn(
        size === 'xs' ? styles.iconSizeXs : size === 'md' ? styles.iconSizeMd : undefined,
        className
      )}
      {...props}
    >
      {children}
    </Button>
  );
}
