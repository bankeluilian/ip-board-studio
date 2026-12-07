export const MM_PER_INCH = 25.4;
export const SCREEN_DPI = 96;
export const PRINT_DPI = 300;

/**
 * Logical Konva stage pixels per millimeter.
 * Using standard 96 DPI CSS ratio gives realistic screen scale (~3.7795 px/mm)
 * and clean integer ratio scaling to 300 DPI export.
 */
export const STAGE_PX_PER_MM = SCREEN_DPI / MM_PER_INCH;
export const EXPORT_PX_PER_MM = PRINT_DPI / MM_PER_INCH;
export const PT_TO_MM = 25.4 / 72;

export type BoardSizePreset =
  | 'A3_PORTRAIT'
  | 'A3_LANDSCAPE'
  | 'A4_PORTRAIT'
  | 'A4_LANDSCAPE'
  | 'CUSTOM';

export interface BoardPresetSpec {
  id: BoardSizePreset;
  label: string;
  shortLabel: string;
  widthMm: number;
  heightMm: number;
}

export const BOARD_SIZE_PRESETS: Record<BoardSizePreset, BoardPresetSpec> = {
  A3_PORTRAIT: {
    id: 'A3_PORTRAIT',
    label: 'A3 竖版 (297 × 420 mm)',
    shortLabel: 'A3 竖版',
    widthMm: 297,
    heightMm: 420,
  },
  A3_LANDSCAPE: {
    id: 'A3_LANDSCAPE',
    label: 'A3 横版 (420 × 297 mm)',
    shortLabel: 'A3 横版',
    widthMm: 420,
    heightMm: 297,
  },
  A4_PORTRAIT: {
    id: 'A4_PORTRAIT',
    label: 'A4 竖版 (210 × 297 mm)',
    shortLabel: 'A4 竖版',
    widthMm: 210,
    heightMm: 297,
  },
  A4_LANDSCAPE: {
    id: 'A4_LANDSCAPE',
    label: 'A4 横版 (297 × 210 mm)',
    shortLabel: 'A4 横版',
    widthMm: 297,
    heightMm: 210,
  },
  CUSTOM: {
    id: 'CUSTOM',
    label: '自定义尺寸 (mm)',
    shortLabel: '自定义',
    widthMm: 297,
    heightMm: 420,
  },
};

export function mmToStagePx(mm: number): number {
  return mm * STAGE_PX_PER_MM;
}

export function stagePxToMm(px: number): number {
  return px / STAGE_PX_PER_MM;
}

export function mmToExportPx(mm: number, dpi = PRINT_DPI): number {
  return Math.round((mm / MM_PER_INCH) * dpi);
}

export function ptToStagePx(pt: number): number {
  return mmToStagePx(pt * PT_TO_MM);
}

export function screenPxToMm(screenPx: number, zoom: number): number {
  const safeZoom = Math.max(zoom, 0.05);
  return screenPx / (STAGE_PX_PER_MM * safeZoom);
}

export function roundMm(value: number, precision = 1): number {
  const factor = Math.pow(10, precision);
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
