import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[12px] font-medium leading-none tracking-tight',
  {
    variants: {
      variant: {
        default: 'border-[var(--border-default)] bg-[var(--surface-sunken)] text-[var(--text-secondary)]',
        accent: 'border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent-text)]',
        outline: 'border-[var(--border-default)] bg-white text-[var(--text-secondary)]',
        success: 'border-[var(--success)]/30 bg-[var(--success-soft)] text-[var(--success)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
