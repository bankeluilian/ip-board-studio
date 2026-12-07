import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PanelRailProps {
  side: 'left' | 'right';
  label: string;
  onExpand: () => void;
}

/**
 * The 28px strip left behind when a side panel is collapsed. It keeps the
 * expand affordance reachable with the mouse, so collapsing is never a
 * one-way trip for someone who does not know the keyboard shortcut.
 */
export function PanelRail({ side, label, onExpand }: PanelRailProps) {
  const Icon = side === 'left' ? ChevronRight : ChevronLeft;

  return (
    <button
      type="button"
      onClick={onExpand}
      title={`展开${label}（${side === 'left' ? '[' : ']'}）`}
      aria-label={`展开${label}`}
      className="group flex h-full w-7 shrink-0 flex-col items-center justify-center gap-2 border-x border-[var(--border-default)] bg-[var(--surface-panel)] py-2 transition-colors hover:bg-[var(--surface-canvas)] cursor-pointer"
    >
      <Icon className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--text-primary)]" />
      <span
        className="shrink-0 text-xs font-medium tracking-wide text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
        style={{ writingMode: 'vertical-rl' }}
      >
        {label}
      </span>
    </button>
  );
}
