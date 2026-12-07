import { getRectAabb, type RectMm } from '@/utils/geometry';
import { clamp, roundMm } from '@/utils/units';

export function boxesOverlap(
  a: RectMm,
  b: RectMm,
  minGapMm = 0,
): boolean {
  const boxA = getRectAabb(a);
  const boxB = getRectAabb(b);
  return !(
    boxA.maxX + minGapMm <= boxB.minX ||
    boxB.maxX + minGapMm <= boxA.minX ||
    boxA.maxY + minGapMm <= boxB.minY ||
    boxB.maxY + minGapMm <= boxA.minY
  );
}

export function clampRectToBoard(
  rect: RectMm,
  boardWidthMm: number,
  boardHeightMm: number,
  marginMm = 0,
): { xMm: number; yMm: number; widthMm: number; heightMm: number } {
  const maxWidth = Math.max(10, boardWidthMm - marginMm * 2);
  const maxHeight = Math.max(10, boardHeightMm - marginMm * 2);
  const widthMm = roundMm(clamp(rect.widthMm, 10, maxWidth), 2);
  const heightMm = roundMm(clamp(rect.heightMm, 10, maxHeight), 2);
  const xMm = roundMm(
    clamp(rect.xMm, marginMm, Math.max(marginMm, boardWidthMm - marginMm - widthMm)),
    2,
  );
  const yMm = roundMm(
    clamp(rect.yMm, marginMm, Math.max(marginMm, boardHeightMm - marginMm - heightMm)),
    2,
  );
  return { xMm, yMm, widthMm, heightMm };
}

/**
 * Scan candidate grid slots inside safe margins to place a module without colliding
 * with locked modules or existing obstacles.
 */
export function findNonOverlappingSpot(
  size: { widthMm: number; heightMm: number },
  obstacles: RectMm[],
  boardWidthMm: number,
  boardHeightMm: number,
  safeMarginMm = 10,
  gapMm = 4,
): { xMm: number; yMm: number } {
  const minX = safeMarginMm;
  const minY = safeMarginMm;
  const maxX = Math.max(minX, boardWidthMm - safeMarginMm - size.widthMm);
  const maxY = Math.max(minY, boardHeightMm - safeMarginMm - size.heightMm);
  const step = Math.max(4, gapMm);

  for (let y = minY; y <= maxY + 0.1; y += step) {
    for (let x = minX; x <= maxX + 0.1; x += step) {
      const candidate: RectMm = {
        xMm: roundMm(x, 2),
        yMm: roundMm(y, 2),
        widthMm: size.widthMm,
        heightMm: size.heightMm,
      };
      const hasOverlap = obstacles.some((obs) => boxesOverlap(candidate, obs, gapMm - 0.5));
      if (!hasOverlap) {
        return { xMm: candidate.xMm, yMm: candidate.yMm };
      }
    }
  }

  return {
    xMm: roundMm(minX, 2),
    yMm: roundMm(minY, 2),
  };
}
