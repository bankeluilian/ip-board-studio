import type { Board } from '@/schemas/board';
import type { ModuleInstance, ModuleSlot } from '@/schemas/module';
import {
  getRectAabb,
  mergeAabbs,
  type AlignDirection,
  type DistributeAxis,
} from '@/utils/geometry';
import { roundMm } from '@/utils/units';

export interface SlotRectMm {
  slot: ModuleSlot;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}

export const MODULE_HEADER_HEIGHT_MM = 9.5;

/**
 * Canvas 2D (`Konva`) cannot resolve CSS `var(--...)` custom properties; keep
 * concrete hex values aligned with `src/index.css` neutral tokens.
 */
export const CANVAS_UI_COLORS = {
  ink: '#17191c',
  secondary: '#4a4f57',
  muted: '#636872',
} as const;

/**
 * Estimate CJK + ASCII pill badge width in pixels so mixed titles fit snugly inside header pills.
 */
export function computeHeaderPillWidthPx(
  title: string,
  fontSizePx: number,
  maxWidthPx: number,
): number {
  const units = Array.from(title).reduce(
    (sum, ch) => sum + (ch.charCodeAt(0) > 127 ? 1.05 : 0.62),
    0,
  );
  return Math.min(maxWidthPx, Math.max(42, units * fontSizePx + 14));
}

/**
 * Compute internal slot bounding boxes in local module mm coordinates.
 * Shared across Konva rendering, AI prompt generation, and tests.
 */
export function computeModuleSlotRects(mod: ModuleInstance): SlotRectMm[] {
  const pad = mod.internalPaddingMm;
  const gap = mod.internalGapMm;
  const headerH = mod.showHeader ? MODULE_HEADER_HEIGHT_MM : 0;

  const contentX = pad;
  const contentY = pad + headerH;
  const contentW = Math.max(8, mod.widthMm - pad * 2);
  const contentH = Math.max(8, mod.heightMm - pad * 2 - headerH);
  const count = mod.slots.length;
  if (count === 0) return [];

  const result: SlotRectMm[] = [];
  const layout = mod.internalLayout;

  if (layout === 'single') {
    const slot = mod.slots[0];
    result.push({
      slot,
      xMm: contentX,
      yMm: contentY,
      widthMm: contentW,
      heightMm: contentH,
    });
    return result;
  }

  if (
    layout === 'row-2' ||
    layout === 'row-3' ||
    layout === 'row-5' ||
    layout === 'swatch-row'
  ) {
    const cols =
      layout === 'row-2'
        ? Math.min(2, count)
        : layout === 'row-3'
          ? Math.min(3, count)
          : layout === 'row-5'
            ? Math.min(5, count)
            : count;
    const rows = Math.ceil(count / cols);
    const cellW = (contentW - gap * (cols - 1)) / cols;
    const cellH = (contentH - gap * (rows - 1)) / rows;
    mod.slots.forEach((slot, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      result.push({
        slot,
        xMm: contentX + col * (cellW + gap),
        yMm: contentY + row * (cellH + gap),
        widthMm: Math.max(4, cellW),
        heightMm: Math.max(4, cellH),
      });
    });
    return result;
  }

  if (layout === 'grid-2x2' || layout === 'grid-3x2' || layout === 'grid-4x2') {
    const cols = layout === 'grid-2x2' ? 2 : layout === 'grid-3x2' ? 3 : 4;
    const rows = Math.ceil(count / cols);
    const cellW = (contentW - gap * (cols - 1)) / cols;
    const cellH = (contentH - gap * (rows - 1)) / rows;
    mod.slots.forEach((slot, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      result.push({
        slot,
        xMm: contentX + col * (cellW + gap),
        yMm: contentY + row * (cellH + gap),
        widthMm: Math.max(4, cellW),
        heightMm: Math.max(4, cellH),
      });
    });
    return result;
  }

  if (layout === 'hero-strip' && count >= 2) {
    const first = mod.slots[0];
    const rest = mod.slots.slice(1);
    const topH = (contentH - gap) * 0.6;
    const bottomH = contentH - gap - topH;

    result.push({
      slot: first,
      xMm: contentX,
      yMm: contentY,
      widthMm: contentW,
      heightMm: Math.max(6, topH),
    });

    const eachW = (contentW - gap * Math.max(0, rest.length - 1)) / rest.length;
    rest.forEach((slot, idx) => {
      result.push({
        slot,
        xMm: contentX + idx * (eachW + gap),
        yMm: contentY + topH + gap,
        widthMm: Math.max(4, eachW),
        heightMm: Math.max(4, bottomH),
      });
    });
    return result;
  }

  if (layout === 'split-top-image' && count >= 2) {
    const first = mod.slots[0];
    const rest = mod.slots.slice(1);
    const textShare = Math.min(0.42, 0.16 * rest.length + 0.08);
    const topH = (contentH - gap) * (1 - textShare);
    const bottomH = contentH - gap - topH;

    result.push({
      slot: first,
      xMm: contentX,
      yMm: contentY,
      widthMm: contentW,
      heightMm: Math.max(6, topH),
    });

    const eachH = (bottomH - gap * Math.max(0, rest.length - 1)) / rest.length;
    rest.forEach((slot, idx) => {
      result.push({
        slot,
        xMm: contentX,
        yMm: contentY + topH + gap + idx * (eachH + gap),
        widthMm: contentW,
        heightMm: Math.max(4, eachH),
      });
    });
    return result;
  }

  if (layout === 'split-left-image' && count >= 2) {
    const first = mod.slots[0];
    const rest = mod.slots.slice(1);
    const leftW = (contentW - gap) * 0.48;
    const rightW = contentW - gap - leftW;

    result.push({
      slot: first,
      xMm: contentX,
      yMm: contentY,
      widthMm: Math.max(6, leftW),
      heightMm: contentH,
    });

    const eachH = (contentH - gap * Math.max(0, rest.length - 1)) / rest.length;
    rest.forEach((slot, idx) => {
      result.push({
        slot,
        xMm: contentX + leftW + gap,
        yMm: contentY + idx * (eachH + gap),
        widthMm: Math.max(6, rightW),
        heightMm: Math.max(4, eachH),
      });
    });
    return result;
  }

  // 'stack' or 'profile-list'
  const eachH = (contentH - gap * (count - 1)) / count;
  mod.slots.forEach((slot, i) => {
    result.push({
      slot,
      xMm: contentX,
      yMm: contentY + i * (eachH + gap),
      widthMm: contentW,
      heightMm: Math.max(4, eachH),
    });
  });
  return result;
}

export type AlignmentTarget = 'selection' | 'artboard' | 'safe-area' | { keyObjectId: string };

export interface DistributionOptions {
  gapMm?: number;
  keyObjectId?: string;
}

export function alignModules(
  modules: ModuleInstance[],
  selectedIds: string[],
  direction: AlignDirection,
  board: Pick<Board, 'widthMm' | 'heightMm' | 'safeMarginMm'>,
  target?: AlignmentTarget,
): ModuleInstance[] {
  const visibleSelection = modules.filter((m) => m.visible && selectedIds.includes(m.id));
  const selected = visibleSelection.filter((m) => !m.locked);
  if (selected.length === 0) return modules;

  const basis = target ?? (selected.length === 1 ? 'safe-area' : 'selection');
  const keyObject = typeof basis === 'object'
    ? visibleSelection.find((mod) => mod.id === basis.keyObjectId)
    : undefined;
  if (typeof basis === 'object' && !keyObject) return modules;

  const marginX = basis === 'safe-area' ? Math.min(board.safeMarginMm, board.widthMm / 2) : 0;
  const marginY = basis === 'safe-area' ? Math.min(board.safeMarginMm, board.heightMm / 2) : 0;
  const bounds = keyObject
    ? getRectAabb(keyObject)
    : basis === 'selection'
      ? mergeAabbs(selected.map(getRectAabb))
      : getRectAabb({
        xMm: marginX,
        yMm: marginY,
        widthMm: board.widthMm - 2 * marginX,
        heightMm: board.heightMm - 2 * marginY,
      });
  if (!bounds) return modules;

  const updates = new Map<string, { xMm: number; yMm: number }>();
  for (const mod of selected) {
    if (mod === keyObject) continue;
    const box = getRectAabb(mod);
    let dx = 0;
    let dy = 0;
    switch (direction) {
      case 'left':
        dx = bounds.minX - box.minX;
        break;
      case 'center-h':
        dx = bounds.centerX - box.centerX;
        break;
      case 'right':
        dx = bounds.maxX - box.maxX;
        break;
      case 'top':
        dy = bounds.minY - box.minY;
        break;
      case 'middle-v':
        dy = bounds.centerY - box.centerY;
        break;
      case 'bottom':
        dy = bounds.maxY - box.maxY;
        break;
    }
    const xMm = dx ? roundMm(mod.xMm + dx, 2) : mod.xMm;
    const yMm = dy ? roundMm(mod.yMm + dy, 2) : mod.yMm;
    if (xMm !== mod.xMm || yMm !== mod.yMm) updates.set(mod.id, { xMm, yMm });
  }

  if (updates.size === 0) return modules;
  return modules.map((m) => {
    const next = updates.get(m.id);
    return next ? { ...m, ...next } : m;
  });
}

export function distributeModules(
  modules: ModuleInstance[],
  selectedIds: string[],
  axis: DistributeAxis,
  options: DistributionOptions = {},
): ModuleInstance[] {
  const fixedGap = options.gapMm;
  if (fixedGap !== undefined && (!Number.isFinite(fixedGap) || fixedGap < 0)) return modules;
  const keyObjectId = options.keyObjectId;
  const horizontal = axis === 'horizontal';
  const coordinate = horizontal ? 'xMm' : 'yMm';
  const sorted = modules
    .filter((mod) => mod.visible && selectedIds.includes(mod.id) && (!mod.locked || mod.id === keyObjectId))
    .map((mod) => {
      const box = getRectAabb(mod);
      return { mod, start: horizontal ? box.minX : box.minY, size: horizontal ? box.width : box.height };
    })
    .sort((a, b) => a.start - b.start);
  if (sorted.length < (fixedGap === undefined ? 3 : 2)) return modules;

  const anchorIndex = keyObjectId ? sorted.findIndex(({ mod }) => mod.id === keyObjectId) : 0;
  if (anchorIndex < 0) return modules;
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const totalSize = sorted.reduce((sum, item) => sum + item.size, 0);
  const gap = fixedGap ?? (last.start + last.size - first.start - totalSize) / (sorted.length - 1);
  const keepLast = fixedGap === undefined && !keyObjectId;
  let cursor = sorted[anchorIndex].start - sorted.slice(0, anchorIndex).reduce((sum, item) => sum + item.size + gap, 0);
  const updates = new Map<string, { xMm: number; yMm: number }>();

  sorted.forEach(({ mod, start, size }, index) => {
    if (index !== anchorIndex && !(keepLast && index === sorted.length - 1)) {
      const next = roundMm(mod[coordinate] + cursor - start, 2);
      if (next !== mod[coordinate]) {
        updates.set(mod.id, { xMm: mod.xMm, yMm: mod.yMm, [coordinate]: next });
      }
    }
    cursor += size + gap;
  });

  if (updates.size === 0) return modules;
  return modules.map((m) => {
    const next = updates.get(m.id);
    return next ? { ...m, ...next } : m;
  });
}

export function reorderModuleZIndex(
  modules: ModuleInstance[],
  selectedIds: string[],
  action: 'front' | 'back' | 'forward' | 'backward',
): ModuleInstance[] {
  if (selectedIds.length === 0) return modules;
  const sorted = [...modules].sort((a, b) => a.zIndex - b.zIndex);
  const selectedSet = new Set(selectedIds);
  const unselected = sorted.filter((m) => !selectedSet.has(m.id));
  const selected = sorted.filter((m) => selectedSet.has(m.id));

  let reordered: ModuleInstance[] = sorted;
  if (action === 'front') {
    reordered = [...unselected, ...selected];
  } else if (action === 'back') {
    reordered = [...selected, ...unselected];
  } else if (action === 'forward') {
    const arr = [...sorted];
    for (let i = arr.length - 2; i >= 0; i--) {
      if (selectedSet.has(arr[i].id) && !selectedSet.has(arr[i + 1].id)) {
        const tmp = arr[i];
        arr[i] = arr[i + 1];
        arr[i + 1] = tmp;
      }
    }
    reordered = arr;
  } else if (action === 'backward') {
    const arr = [...sorted];
    for (let i = 1; i < arr.length; i++) {
      if (selectedSet.has(arr[i].id) && !selectedSet.has(arr[i - 1].id)) {
        const tmp = arr[i];
        arr[i] = arr[i - 1];
        arr[i - 1] = tmp;
      }
    }
    reordered = arr;
  }

  return reordered.map((m, idx) => ({ ...m, zIndex: idx }));
}

const MIN_CANVAS_ZOOM = 0.02;
const MAX_CANVAS_ZOOM = 8;

export interface CanvasView {
  zoom: number;
  panX: number;
  panY: number;
}

export function zoomCanvasAt(view: CanvasView, scale: number, pivot: { x: number; y: number }): CanvasView {
  const zoom = Math.min(MAX_CANVAS_ZOOM, Math.max(MIN_CANVAS_ZOOM, scale));
  const ratio = zoom / view.zoom;
  return {
    zoom,
    panX: pivot.x - (pivot.x - view.panX) * ratio,
    panY: pivot.y - (pivot.y - view.panY) * ratio,
  };
}

export function computeFitZoom(
  boardWidthMm: number,
  boardHeightMm: number,
  viewportWidthPx: number,
  viewportHeightPx: number,
  stagePxPerMm: number,
  paddingPx = 56,
  maxZoom = 1.5,
): number {
  const boardPxW = boardWidthMm * stagePxPerMm;
  const boardPxH = boardHeightMm * stagePxPerMm;
  const padding = Math.min(paddingPx, viewportWidthPx / 4, viewportHeightPx / 4);
  const availW = Math.max(1, viewportWidthPx - padding * 2);
  const availH = Math.max(1, viewportHeightPx - padding * 2);
  return Math.max(MIN_CANVAS_ZOOM, Math.min(availW / boardPxW, availH / boardPxH, maxZoom));
}
