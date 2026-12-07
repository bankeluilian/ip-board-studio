import { useState } from 'react';
import { cn } from '@/lib/utils';

interface CommitInputProps {
  value: string;
  onCommit: (next: string) => void;
  placeholder?: string;
  className?: string;
  maxLength?: number;
  disabled?: boolean;
  'aria-label'?: string;
}

/**
 * Input that updates draft locally and commits once on blur or Enter
 * so Undo history isn't flooded per keystroke.
 */
export function CommitInput({
  value,
  onCommit,
  placeholder,
  className,
  maxLength,
  disabled,
  'aria-label': ariaLabel,
}: CommitInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const current = draft ?? value;

  const commit = () => {
    if (draft !== null && draft !== value) {
      onCommit(draft);
    }
    setDraft(null);
  };

  return (
    <input
      type="text"
      aria-label={ariaLabel}
      disabled={disabled}
      maxLength={maxLength}
      placeholder={placeholder}
      value={current}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          setDraft(null);
          e.currentTarget.blur();
        }
      }}
      className={cn(
        'flex h-7 w-full rounded-[5px] border border-[#e1dfd5] bg-[#fffefa] px-2 text-xs text-[#252923] placeholder:text-[#8a8d94] focus:border-[#c85f34] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
    />
  );
}

interface CommitNumberFieldProps {
  label: string;
  value: number;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onCommit: (next: number) => void;
}

export function CommitNumberField({
  label,
  value,
  suffix = 'mm',
  min,
  max,
  step = 0.5,
  disabled,
  onCommit,
}: CommitNumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const displayed = draft ?? String(Number(value.toFixed(1)));

  const commit = () => {
    if (draft === null) return;
    let parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(null);
      return;
    }
    if (min !== undefined) parsed = Math.max(min, parsed);
    if (max !== undefined) parsed = Math.min(max, parsed);
    if (parsed !== value) {
      onCommit(parsed);
    }
    setDraft(null);
  };

  return (
    <label
      className={cn(
        'flex h-8 items-center gap-1 rounded-[5px] border border-[#e1dfd5] bg-[#fffefa] px-2 text-xs focus-within:border-[#c85f34]',
        disabled && 'opacity-50',
      )}
    >
      <span className="shrink-0 text-[11px] text-[#676c60]">{label}</span>
      <input
        type="number"
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        value={displayed}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          else if (e.key === 'Escape') {
            setDraft(null);
            e.currentTarget.blur();
          }
        }}
        className="min-w-0 flex-1 bg-transparent text-right text-xs text-[#252923] studio-tabular focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      {suffix && (
        <small className="shrink-0 text-[10px] text-[#77796e]">{suffix}</small>
      )}
    </label>
  );
}
