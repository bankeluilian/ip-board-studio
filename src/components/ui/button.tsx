import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d46b2c]/40 disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none',
  {
    variants: {
      variant: {
        default:
          'bg-[#d46b2c] text-white hover:bg-[#be5d22] border border-[#be5d22]/40 shadow-xs',
        secondary:
          'bg-[#efede8] text-[#1f2124] hover:bg-[#e5e2db] border border-[#e1dfd8]',
        outline:
          'bg-white text-[#1f2124] hover:bg-[#f6f5f2] border border-[#e1dfd8]',
        ghost:
          'bg-transparent text-[#5a5d64] hover:bg-[#efede8] hover:text-[#1f2124]',
        destructive:
          'bg-[#c6463c] text-white hover:bg-[#ad3a31] border border-[#ad3a31]/40',
      },
      size: {
        default: 'h-8 px-3 py-1.5',
        sm: 'h-7 px-2.5 text-[11px]',
        xs: 'h-6 px-2 text-[11px]',
        lg: 'h-9 px-4 text-sm',
        icon: 'h-7 w-7 p-0',
        'icon-sm': 'h-6 w-6 p-0',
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
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  ),
);
Button.displayName = 'Button';
