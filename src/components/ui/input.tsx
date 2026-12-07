import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-7 w-full rounded-[5px] border border-[#e1dfd8] bg-white px-2.5 py-1 text-xs text-[#1f2124] placeholder:text-[#8a8d94] focus:border-[#d46b2c] focus:outline-none focus:ring-1 focus:ring-[#d46b2c]/25 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';
