import { STAGE_PX_PER_MM } from '@/utils/units';

interface BoardRulersProps {
  zoom: number;
  panX: number;
  panY: number;
  width: number;
  height: number;
  cursorMm: { x: number; y: number } | null;
}

export function BoardRulers({
  zoom,
  panX,
  panY,
  width,
  height,
  cursorMm,
}: BoardRulersProps) {
  const pxPerMm = STAGE_PX_PER_MM * zoom;
  const step = pxPerMm < 1.2 ? 20 : pxPerMm < 2.6 ? 10 : 5;

  const renderMarks = (axis: 'x' | 'y', viewLength: number) => {
    const offset = axis === 'x' ? panX : panY;
    const startMm = Math.floor(-offset / (step * pxPerMm)) * step;
    const count = Math.ceil(viewLength / (step * pxPerMm)) + 3;

    return Array.from({ length: Math.max(0, count) }, (_, i) => {
      const mm = startMm + i * step;
      const major = mm % (step * 2) === 0;
      const px = offset + mm * pxPerMm;
      if (px < 0 || px > viewLength) return null;

      return (
        <span
          key={mm}
          className={`absolute block bg-[var(--border-strong)] ${
            axis === 'x'
              ? major
                ? 'bottom-0 h-[5px] w-px'
                : 'bottom-0 h-[3px] w-px'
              : major
                ? 'right-0 h-px w-[6px]'
                : 'right-0 h-px w-[4px]'
          }`}
          style={axis === 'x' ? { left: px } : { top: px }}
        >
          {major && (
            <small
              className={`absolute text-[10px] leading-none text-[var(--text-muted)] studio-tabular whitespace-nowrap ${
                axis === 'x'
                  ? 'bottom-[3px] left-[3px]'
                  : 'right-[7px] top-[2px]'
              }`}
            >
              {mm}
            </small>
          )}
        </span>
      );
    });
  };

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-0 z-10 h-[18px] overflow-hidden border-b border-[var(--border-default)] bg-[var(--surface-canvas)]"
      >
        {renderMarks('x', width)}
        {cursorMm && (
          <span
            className="absolute bottom-0 top-0 w-px bg-[var(--accent)]"
            style={{ left: panX + cursorMm.x * pxPerMm }}
          />
        )}
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 top-0 z-10 w-[24px] overflow-hidden border-r border-[var(--border-default)] bg-[var(--surface-canvas)]"
      >
        {renderMarks('y', height)}
        {cursorMm && (
          <span
            className="absolute left-0 right-0 h-px bg-[var(--accent)]"
            style={{ top: panY + cursorMm.y * pxPerMm }}
          />
        )}
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-20 grid h-[18px] w-[24px] place-items-center border-b border-r border-[var(--border-default)] bg-[var(--surface-sunken)] text-[10px] font-medium text-[var(--text-muted)]"
      >
        mm
      </div>
    </>
  );
}
