import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Buttons.
 *
 * Sizing: 32px default / 28px sm / 24px xs / 36px lg. On coarse pointers every
 * size gains height so the tap target clears 40px without changing the visual
 * weight on desktop.
 *
 * Hierarchy: `default` is the single primary action per view. `secondary` and
 * `outline` are for supporting actions, `ghost` for dense toolbars, and
 * `destructive` for irreversible ones. Keeping one primary per view is what
 * makes the hierarchy readable, so prefer `outline` for a second action.
 */
const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px]',
    'font-medium transition-colors select-none cursor-pointer',
    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-ring)]',
    'disabled:pointer-events-none disabled:opacity-45',
  ].join(' '),
  {
    variants: {
      variant: {
        default:
          'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)] shadow-xs',
        secondary:
          'bg-[var(--surface-sunken)] text-[var(--text-primary)] hover:bg-[var(--surface-active)]',
        outline:
          'bg-[var(--surface-raised)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]',
        ghost:
          'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]',
        destructive:
          'bg-[var(--danger)] text-white hover:bg-[var(--danger-hover)] shadow-xs',
      },
      size: {
        default: 'h-8 px-3 text-[13px]',
        sm: 'h-7 px-2.5 text-[12px]',
        xs: 'h-6 px-2 text-[12px]',
        lg: 'h-9 px-4 text-[14px]',
        icon: 'h-8 w-8 p-0',
        'icon-sm': 'h-7 w-7 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        buttonVariants({ variant, size }),
        // Touch targets: grow the hit area on coarse pointers.
        '[@media(pointer:coarse)]:min-h-[40px]',
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
