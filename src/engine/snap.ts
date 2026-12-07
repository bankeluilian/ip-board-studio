import type { Board } from '@/schemas/board';
import { getRectAabb, type RectMm } from '@/utils/geometry';
import { roundMm, screenPxToMm } from '@/utils/units';

export type SnapTargetKind =
  | 'canvas-center'
  | 'canvas-edge'
  | 'safe-margin'
  | 'module-edge'
  | 'module-center'
  | 'equal-spacing'
  | 'grid';

export interface SnapGuide {
  id: string;
  orientation: 'vertical' | 'horizontal';
  positionMm: number;
  startMm: number;
  endMm: number;
  kind: SnapTargetKind;
  label?: string;
}

export interface SpacingGuide {
  id: string;
  orientation: 'horizontal' | 'vertical';
  fromMm: number;
  toMm: number;
  crossMm: number;
  gapMm: number;
}

export interface SnapInput {
  movingRect: RectMm;
  otherRects: RectMm[];
  board: Pick<
    Board,
    'widthMm' | 'heightMm' | 'safeMarginMm' | 'gridSpacingMm' | 'snapEnabled'
  >;
  zoom: number;
  screenThresholdPx?: number;
}

export interface SnapResult {
  xMm: number;
  yMm: number;
  guides: SnapGuide[];
  spacingGuides: SpacingGuide[];
}

interface AxisCandidate {
  delta: number;
  absDelta: number;
  priority: number;
  guide: SnapGuide;
}

/**
 * Compute smart snapping offsets and visual alignment guides in mm,
 * using a screen-pixel threshold converted at the current canvas zoom.
 */
export function computeSmartSnap({
  movingRect,
  otherRects,
  board,
  zoom,
  screenThresholdPx = 8,
}: SnapInput): SnapResult {
  if (!board.snapEnabled) {
    return {
      xMm: roundMm(movingRect.xMm, 2),
      yMm: roundMm(movingRect.yMm, 2),
      guides: [],
      spacingGuides: [],
    };
  }

  const thresholdMm = screenPxToMm(screenThresholdPx, zoom);
  const movingBox = getRectAabb(movingRect);
  const otherBoxes = otherRects.map((r) => getRectAabb(r));

  const xCandidates: AxisCandidate[] = [];
  const yCandidates: AxisCandidate[] = [];

  const pushX = (
    targetX: number,
    anchorX: number,
    kind: SnapTargetKind,
    priority: number,
    startMm = 0,
    endMm = board.heightMm,
    label?: string,
  ) => {
    const delta = targetX - anchorX;
    const absDelta = Math.abs(delta);
    if (absDelta <= thresholdMm) {
      xCandidates.push({
        delta,
        absDelta,
        priority,
        guide: {
          id: `v-${kind}-${roundMm(targetX, 2)}`,
          orientation: 'vertical',
          positionMm: targetX,
          startMm,
          endMm,
          kind,
          label,
        },
      });
    }
  };

  const pushY = (
    targetY: number,
    anchorY: number,
    kind: SnapTargetKind,
    priority: number,
    startMm = 0,
    endMm = board.widthMm,
    label?: string,
  ) => {
    const delta = targetY - anchorY;
    const absDelta = Math.abs(delta);
    if (absDelta <= thresholdMm) {
      yCandidates.push({
        delta,
        absDelta,
        priority,
        guide: {
          id: `h-${kind}-${roundMm(targetY, 2)}`,
          orientation: 'horizontal',
          positionMm: targetY,
          startMm,
          endMm,
          kind,
          label,
        },
      });
    }
  };

  // 1. Canvas center lines
  const canvasCx = board.widthMm / 2;
  const canvasCy = board.heightMm / 2;
  pushX(canvasCx, movingBox.centerX, 'canvas-center', 1, 0, board.heightMm, '中线');
  pushY(canvasCy, movingBox.centerY, 'canvas-center', 1, 0, board.widthMm, '中线');

  // 2. Canvas edges
  pushX(0, movingBox.minX, 'canvas-edge', 2);
  pushX(board.widthMm, movingBox.maxX, 'canvas-edge', 2);
  pushY(0, movingBox.minY, 'canvas-edge', 2);
  pushY(board.heightMm, movingBox.maxY, 'canvas-edge', 2);

  // 3. Safe margins
  if (board.safeMarginMm > 0) {
    const m = board.safeMarginMm;
    pushX(m, movingBox.minX, 'safe-margin', 2, 0, board.heightMm, '安全边距');
    pushX(
      board.widthMm - m,
      movingBox.maxX,
      'safe-margin',
      2,
      0,
      board.heightMm,
      '安全边距',
    );
    pushY(m, movingBox.minY, 'safe-margin', 2, 0, board.widthMm, '安全边距');
    pushY(
      board.heightMm - m,
      movingBox.maxY,
      'safe-margin',
      2,
      0,
      board.widthMm,
      '安全边距',
    );
  }

  // 4. Other modules' edges and centers
  for (const box of otherBoxes) {
    const vStart = Math.min(movingBox.minY, box.minY);
    const vEnd = Math.max(movingBox.maxY, box.maxY);
    const hStart = Math.min(movingBox.minX, box.minX);
    const hEnd = Math.max(movingBox.maxX, box.maxX);

    pushX(box.centerX, movingBox.centerX, 'module-center', 2, vStart, vEnd);
    pushX(box.minX, movingBox.minX, 'module-edge', 3, vStart, vEnd);
    pushX(box.maxX, movingBox.maxX, 'module-edge', 3, vStart, vEnd);
    pushX(box.maxX, movingBox.minX, 'module-edge', 3, vStart, vEnd);
    pushX(box.minX, movingBox.maxX, 'module-edge', 3, vStart, vEnd);

    pushY(box.centerY, movingBox.centerY, 'module-center', 2, hStart, hEnd);
    pushY(box.minY, movingBox.minY, 'module-edge', 3, hStart, hEnd);
    pushY(box.maxY, movingBox.maxY, 'module-edge', 3, hStart, hEnd);
    pushY(box.maxY, movingBox.minY, 'module-edge', 3, hStart, hEnd);
    pushY(box.minY, movingBox.maxY, 'module-edge', 3, hStart, hEnd);
  }

  // 5. Equal spacing between pairs of modules on same row/column band
  const spacingGuides: SpacingGuide[] = [];
  if (otherBoxes.length >= 2) {
    const rowBoxes = otherBoxes
      .filter(
        (b) => Math.min(b.maxY, movingBox.maxY) - Math.max(b.minY, movingBox.minY) > 2,
      )
      .sort((a, b) => a.minX - b.minX);

    for (let i = 0; i < rowBoxes.length - 1; i++) {
      const a = rowBoxes[i];
      const b = rowBoxes[i + 1];
      const gap = b.minX - a.maxX;
      if (gap > 1) {
        pushX(b.maxX + gap, movingBox.minX, 'equal-spacing', 3, b.minY, b.maxY, `${roundMm(gap)}mm`);
        pushX(a.minX - gap, movingBox.maxX, 'equal-spacing', 3, a.minY, a.maxY, `${roundMm(gap)}mm`);
      }
    }

    const colBoxes = otherBoxes
      .filter(
        (b) => Math.min(b.maxX, movingBox.maxX) - Math.max(b.minX, movingBox.minX) > 2,
      )
      .sort((a, b) => a.minY - b.minY);

    for (let i = 0; i < colBoxes.length - 1; i++) {
      const a = colBoxes[i];
      const b = colBoxes[i + 1];
      const gap = b.minY - a.maxY;
      if (gap > 1) {
        pushY(b.maxY + gap, movingBox.minY, 'equal-spacing', 3, b.minX, b.maxX, `${roundMm(gap)}mm`);
        pushY(a.minY - gap, movingBox.maxY, 'equal-spacing', 3, a.minX, a.maxX, `${roundMm(gap)}mm`);
      }
    }
  }

  // 6. Grid lines
  const grid = board.gridSpacingMm;
  if (grid > 0) {
    const nearestGridX = Math.round(movingBox.minX / grid) * grid;
    pushX(nearestGridX, movingBox.minX, 'grid', 5, 0, board.heightMm);
    const nearestGridY = Math.round(movingBox.minY / grid) * grid;
    pushY(nearestGridY, movingBox.minY, 'grid', 5, 0, board.widthMm);
  }

  const pickBest = (candidates: AxisCandidate[]): AxisCandidate | null => {
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.absDelta - b.absDelta;
    });
    return candidates[0];
  };

  const bestX = pickBest(xCandidates);
  const bestY = pickBest(yCandidates);

  const snappedX = roundMm(movingRect.xMm + (bestX?.delta ?? 0), 2);
  const snappedY = roundMm(movingRect.yMm + (bestY?.delta ?? 0), 2);

  const guides: SnapGuide[] = [];
  if (bestX && bestX.guide.kind !== 'grid') guides.push(bestX.guide);
  if (bestY && bestY.guide.kind !== 'grid') guides.push(bestY.guide);

  const snappedBox = getRectAabb({ ...movingRect, xMm: snappedX, yMm: snappedY });
  const rowNeighbors = otherBoxes
    .filter(
      (b) => Math.min(b.maxY, snappedBox.maxY) - Math.max(b.minY, snappedBox.minY) > 2,
    )
    .sort((a, b) => a.minX - b.minX);
  const leftN = [...rowNeighbors].reverse().find((b) => b.maxX <= snappedBox.minX + 0.1);
  const rightN = rowNeighbors.find((b) => b.minX >= snappedBox.maxX - 0.1);
  if (leftN && rightN) {
    const gL = roundMm(snappedBox.minX - leftN.maxX, 1);
    const gR = roundMm(rightN.minX - snappedBox.maxX, 1);
    if (Math.abs(gL - gR) < 0.25 && gL > 0.5) {
      const midY = (Math.max(snappedBox.minY, leftN.minY) + Math.min(snappedBox.maxY, leftN.maxY)) / 2;
      spacingGuides.push(
        {
          id: 'eq-h-1',
          orientation: 'horizontal',
          fromMm: leftN.maxX,
          toMm: snappedBox.minX,
          crossMm: midY,
          gapMm: gL,
        },
        {
          id: 'eq-h-2',
          orientation: 'horizontal',
          fromMm: snappedBox.maxX,
          toMm: rightN.minX,
          crossMm: midY,
          gapMm: gR,
        },
      );
    }
  }

  return {
    xMm: snappedX,
    yMm: snappedY,
    guides,
    spacingGuides,
  };
}

/**
 * Snap an edge coordinate (used while resizing via Transformer handles)
 * to safe margins, module edges, canvas centers, or grid lines.
 */
export function snapResizeEdgeMm(params: {
  valueMm: number;
  axis: 'x' | 'y';
  otherRects: RectMm[];
  board: Pick<
    Board,
    'widthMm' | 'heightMm' | 'safeMarginMm' | 'gridSpacingMm' | 'snapEnabled'
  >;
  zoom: number;
  screenThresholdPx?: number;
}): { valueMm: number; guide?: SnapGuide } {
  const { valueMm, axis, otherRects, board, zoom, screenThresholdPx = 7 } = params;
  if (!board.snapEnabled) return { valueMm: roundMm(valueMm, 2) };

  const thresholdMm = screenPxToMm(screenThresholdPx, zoom);
  const limit = axis === 'x' ? board.widthMm : board.heightMm;
  const crossLimit = axis === 'x' ? board.heightMm : board.widthMm;
  const orientation = axis === 'x' ? 'vertical' : 'horizontal';

  const targets: Array<{ pos: number; kind: SnapTargetKind; priority: number; label?: string }> = [
    { pos: limit / 2, kind: 'canvas-center', priority: 1, label: '中线' },
    { pos: 0, kind: 'canvas-edge', priority: 2 },
    { pos: limit, kind: 'canvas-edge', priority: 2 },
  ];

  if (board.safeMarginMm > 0) {
    targets.push(
      { pos: board.safeMarginMm, kind: 'safe-margin', priority: 2, label: '安全边距' },
      { pos: limit - board.safeMarginMm, kind: 'safe-margin', priority: 2, label: '安全边距' },
    );
  }

  for (const r of otherRects) {
    const box = getRectAabb(r);
    targets.push(
      { pos: axis === 'x' ? box.minX : box.minY, kind: 'module-edge', priority: 3 },
      { pos: axis === 'x' ? box.maxX : box.maxY, kind: 'module-edge', priority: 3 },
    );
  }

  if (board.gridSpacingMm > 0) {
    targets.push({
      pos: Math.round(valueMm / board.gridSpacingMm) * board.gridSpacingMm,
      kind: 'grid',
      priority: 5,
    });
  }

  const hits = targets
    .map((t) => ({ ...t, dist: Math.abs(t.pos - valueMm) }))
    .filter((t) => t.dist <= thresholdMm)
    .sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : a.dist - b.dist));

  const best = hits[0];
  if (!best) return { valueMm: roundMm(valueMm, 2) };

  return {
    valueMm: roundMm(best.pos, 2),
    guide:
      best.kind === 'grid'
        ? undefined
        : {
            id: `rs-${axis}-${roundMm(best.pos, 1)}`,
            orientation,
            positionMm: best.pos,
            startMm: 0,
            endMm: crossLimit,
            kind: best.kind,
            label: best.label,
          },
  };
}

/**
 * Snap rotation angles to 15-degree increments when Shift is held,
 * or subtly near 0/90/-90/180 degrees.
 */
export function snapRotationAngle(degrees: number, shiftHeld = false): number {
  if (shiftHeld) {
    return Math.round(degrees / 15) * 15;
  }
  const anchors = [-180, -135, -90, -45, 0, 45, 90, 135, 180];
  for (const a of anchors) {
    if (Math.abs(degrees - a) <= 3) return a;
  }
  return roundMm(degrees, 1);
}
