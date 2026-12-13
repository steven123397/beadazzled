import type { ComponentProps } from 'react';

import input from '@/components/arc/input/input.module.css';
import textarea from '@/components/arc/textarea/textarea.module.css';
import { cn } from '@/lib/utils';
import styles from './input.module.css';

type NamedField = { 'aria-label': string; monospace?: boolean };
export type InputProps = ComponentProps<'input'> & NamedField & { controlSize?: 'sm' | 'md' };
export type TextareaProps = ComponentProps<'textarea'> & NamedField;

// Inline editors and search have their own labels and validation. Reuse Arc's
// control styles without mounting its label, hint and animated error rows.
export function Input({ className, monospace, controlSize = 'sm', ...props }: InputProps) {
  return (
    <input
      className={cn(
        input.input,
        controlSize === 'sm' && styles.small,
        monospace && styles.mono,
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, monospace, ...props }: TextareaProps) {
  return (
    <textarea className={cn(textarea.control, monospace && styles.mono, className)} {...props} />
  );
}
