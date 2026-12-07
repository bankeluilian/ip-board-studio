import * as React from 'react';
import { cn } from '@/lib/utils';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[68px] w-full rounded-[5px] border border-[#e1dfd8] bg-white px-2.5 py-1.5 text-xs text-[#1f2124] placeholder:text-[#8a8d94] focus:border-[#d46b2c] focus:outline-none focus:ring-1 focus:ring-[#d46b2c]/25 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';
