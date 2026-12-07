export interface RectMm {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotation?: number;
}

export interface AabbMm {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

/**
 * Compute axis-aligned bounding box in mm for a potentially rotated rectangle
 * rotated around its top-left corner (Konva's default Node origin) or center.
 * Modules rotate around their top-left or explicit center; here we standardize
 * on top-left coordinates `(xMm, yMm)` with rotation around top-left `(0,0)` in Konva
 * unless offset is used. Let's rotate around the module center for natural UX!
 */
export function getRectAabb(rect: RectMm): AabbMm {
  const angle = ((rect.rotation ?? 0) * Math.PI) / 180;
  if (Math.abs(angle) < 1e-6) {
    return {
      minX: rect.xMm,
      minY: rect.yMm,
      maxX: rect.xMm + rect.widthMm,
      maxY: rect.yMm + rect.heightMm,
      width: rect.widthMm,
      height: rect.heightMm,
      centerX: rect.xMm + rect.widthMm / 2,
      centerY: rect.yMm + rect.heightMm / 2,
    };
  }

  const cx = rect.xMm + rect.widthMm / 2;
  const cy = rect.yMm + rect.heightMm / 2;
  const hw = rect.widthMm / 2;
  const hh = rect.heightMm / 2;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const halfW = hw * cos + hh * sin;
  const halfH = hw * sin + hh * cos;

  return {
    minX: cx - halfW,
    minY: cy - halfH,
    maxX: cx + halfW,
    maxY: cy + halfH,
    width: halfW * 2,
    height: halfH * 2,
    centerX: cx,
    centerY: cy,
  };
}

export function mergeAabbs(boxes: AabbMm[]): AabbMm | null {
  if (boxes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const box of boxes) {
    if (box.minX < minX) minX = box.minX;
    if (box.minY < minY) minY = box.minY;
    if (box.maxX > maxX) maxX = box.maxX;
    if (box.maxY > maxY) maxY = box.maxY;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

export type AlignDirection =
  | 'left'
  | 'center-h'
  | 'right'
  | 'top'
  | 'middle-v'
  | 'bottom';

export type DistributeAxis = 'horizontal' | 'vertical';
