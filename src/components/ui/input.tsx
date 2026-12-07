import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-8 w-full rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] px-2.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 [@media(pointer:coarse)]:h-10',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';
