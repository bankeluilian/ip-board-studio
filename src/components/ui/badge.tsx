import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[10px] font-medium leading-none tracking-tight',
  {
    variants: {
      variant: {
        default: 'border-[#e1dfd8] bg-[#efede8] text-[#5a5d64]',
        accent: 'border-[#d46b2c]/30 bg-[#f7ece4] text-[#b4531d]',
        outline: 'border-[#e1dfd8] bg-white text-[#5a5d64]',
        success: 'border-[#2f7d5b]/30 bg-[#eaf4ef] text-[#246649]',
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
