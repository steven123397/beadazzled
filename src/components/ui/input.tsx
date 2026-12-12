import type { ComponentProps } from 'react';

import { Input as ArcInput } from '@/components/arc/input/input';
import { Textarea as ArcTextarea } from '@/components/arc/textarea/textarea';
import { cn } from '@/lib/utils';

import styles from './input.module.css';

export type InputProps = ComponentProps<'input'> & {
  /** `md` matches the 32px filter-row controls; `sm` stays the compact default. */
  controlSize?: 'sm' | 'md';
};

/**
 * The app's text field on Arc's Input. Arc requires a visible label, so the
 * caller's aria-label (or placeholder) becomes that label and is clipped for
 * sighted users: the accessible name and every native attribute behave as
 * before. The wrapper also carries the caller's className so width/height
 * utilities keep applying at the layout level they targeted on the bare
 * input.
 */
export function Input({
  className,
  controlSize = 'sm',
  placeholder,
  'aria-label': ariaLabel,
  ...props
}: InputProps) {
  return (
    <span className={cn(styles.fieldWrap, controlSize === 'sm' && styles.sizeSm, className)}>
      <ArcInput
        label={ariaLabel ?? placeholder ?? '输入'}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={className}
        {...props}
      />
    </span>
  );
}

export type TextareaProps = ComponentProps<'textarea'>;

/** The app's multiline field on Arc's Textarea; same label treatment as Input. */
export function Textarea({
  className,
  placeholder,
  'aria-label': ariaLabel,
  ...props
}: TextareaProps) {
  return (
    <span className={cn(styles.fieldWrap, className)}>
      <ArcTextarea
        label={ariaLabel ?? placeholder ?? '文本'}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={className}
        {...props}
      />
    </span>
  );
}
