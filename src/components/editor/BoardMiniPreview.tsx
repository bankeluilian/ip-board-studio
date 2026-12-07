import type { ModuleInstance } from '@/schemas/module';

interface BoardMiniPreviewProps {
  widthMm: number;
  heightMm: number;
  backgroundColor: string;
  accentColor: string;
  modules: ModuleInstance[];
  showHeader?: boolean;
  className?: string;
}

/**
 * Renders a crisp, proportional miniature schematic preview strictly from real
 * module millimeter coordinates and styles.
 */
export function BoardMiniPreview({
  widthMm,
  heightMm,
  backgroundColor,
  accentColor,
  modules,
  showHeader = true,
  className = '',
}: BoardMiniPreviewProps) {
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-sunken)] p-2 ${className}`}
    >
      <svg
        viewBox={`0 0 ${widthMm} ${heightMm}`}
        className="max-h-full max-w-full rounded-[4px] shadow-xs"
        style={{ backgroundColor }}
      >
        <rect
          x={0}
          y={0}
          width={widthMm}
          height={heightMm}
          fill={backgroundColor}
        />

        {showHeader && (
          <g opacity={0.65}>
            <rect x={10} y={10} width={widthMm * 0.42} height={4.5} rx={1} fill="#1F2124" />
            <rect x={10} y={17} width={widthMm * 0.28} height={2.2} rx={1} fill="var(--text-muted)" />
            <line
              x1={10}
              y1={23}
              x2={widthMm - 10}
              y2={23}
              stroke="#D5D2CA"
              strokeWidth={0.8}
            />
          </g>
        )}

        {modules
          .filter((m) => m.visible)
          .map((mod) => {
            const isHero = mod.importance === 'hero';
            return (
              <g key={mod.id}>
                <rect
                  x={mod.xMm}
                  y={mod.yMm}
                  width={mod.widthMm}
                  height={mod.heightMm}
                  rx={mod.style.borderRadiusMm}
                  fill={mod.style.backgroundColor}
                  stroke={isHero ? accentColor : mod.style.borderColor}
                  strokeWidth={isHero ? 1.4 : 0.9}
                />
                {mod.showHeader && (
                  <rect
                    x={mod.xMm + 4}
                    y={mod.yMm + 4}
                    width={Math.min(mod.widthMm - 8, 28)}
                    height={3}
                    rx={0.8}
                    fill={mod.style.accentColor}
                    opacity={0.85}
                  />
                )}
                {mod.slots.some((s) => s.type === 'image') && (
                  <rect
                    x={mod.xMm + 4}
                    y={mod.yMm + (mod.showHeader ? 10 : 4)}
                    width={Math.max(4, mod.widthMm - 8)}
                    height={Math.max(4, mod.heightMm * 0.52)}
                    rx={1.5}
                    fill={isHero ? accentColor : '#D5D2C9'}
                    opacity={isHero ? 0.16 : 0.38}
                  />
                )}
              </g>
            );
          })}
      </svg>
    </div>
  );
}
