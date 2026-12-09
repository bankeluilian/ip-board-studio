import { useRef, useState } from 'react';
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
  const cancelled = useRef(false);
  const current = draft ?? value;

  const commit = () => {
    if (!cancelled.current && draft !== null && draft !== value) {
      onCommit(draft);
    }
    cancelled.current = false;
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
          e.preventDefault();
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          cancelled.current = true;
          e.currentTarget.blur();
        }
      }}
      className={cn(
        'flex h-7 w-full rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] px-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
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
        'flex h-8 items-center gap-1 rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] px-2 text-xs focus-within:border-[var(--accent)]',
        disabled && 'opacity-50',
      )}
    >
      <span className="shrink-0 text-[12px] text-[var(--text-muted)]">{label}</span>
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
        className="min-w-0 flex-1 bg-transparent text-right text-xs text-[var(--text-primary)] studio-tabular focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      {suffix && (
        <small className="shrink-0 text-[12px] text-[var(--text-muted)]">{suffix}</small>
      )}
    </label>
  );
}
