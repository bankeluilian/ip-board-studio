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

export function alignModules(
  modules: ModuleInstance[],
  selectedIds: string[],
  direction: AlignDirection,
  board: Pick<Board, 'widthMm' | 'heightMm' | 'safeMarginMm'>,
): ModuleInstance[] {
  const selected = modules.filter((m) => selectedIds.includes(m.id) && !m.locked);
  if (selected.length === 0) return modules;

  // If only 1 module selected, align relative to board safe area; otherwise relative to selection bounds
  const selectionBounds =
    selected.length === 1
      ? {
          minX: board.safeMarginMm,
          minY: board.safeMarginMm,
          maxX: board.widthMm - board.safeMarginMm,
          maxY: board.heightMm - board.safeMarginMm,
          width: board.widthMm - board.safeMarginMm * 2,
          height: board.heightMm - board.safeMarginMm * 2,
          centerX: board.widthMm / 2,
          centerY: board.heightMm / 2,
        }
      : mergeAabbs(selected.map((m) => getRectAabb(m)));

  if (!selectionBounds) return modules;

  const updates = new Map<string, { xMm: number; yMm: number }>();
  for (const mod of selected) {
    const box = getRectAabb(mod);
    let dx = 0;
    let dy = 0;
    switch (direction) {
      case 'left':
        dx = selectionBounds.minX - box.minX;
        break;
      case 'center-h':
        dx = selectionBounds.centerX - box.centerX;
        break;
      case 'right':
        dx = selectionBounds.maxX - box.maxX;
        break;
      case 'top':
        dy = selectionBounds.minY - box.minY;
        break;
      case 'middle-v':
        dy = selectionBounds.centerY - box.centerY;
        break;
      case 'bottom':
        dy = selectionBounds.maxY - box.maxY;
        break;
    }
    updates.set(mod.id, {
      xMm: roundMm(mod.xMm + dx, 2),
      yMm: roundMm(mod.yMm + dy, 2),
    });
  }

  return modules.map((m) => {
    const next = updates.get(m.id);
    return next ? { ...m, ...next } : m;
  });
}

export function distributeModules(
  modules: ModuleInstance[],
  selectedIds: string[],
  axis: DistributeAxis,
): ModuleInstance[] {
  const selected = modules.filter((m) => selectedIds.includes(m.id) && !m.locked);
  if (selected.length < 3) return modules;

  const sorted = [...selected].sort((a, b) => {
    const boxA = getRectAabb(a);
    const boxB = getRectAabb(b);
    return axis === 'horizontal' ? boxA.minX - boxB.minX : boxA.minY - boxB.minY;
  });

  const boxes = sorted.map((m) => getRectAabb(m));
  const first = boxes[0];
  const last = boxes[boxes.length - 1];

  const updates = new Map<string, { xMm: number; yMm: number }>();

  if (axis === 'horizontal') {
    const totalContentW = boxes.reduce((sum, b) => sum + b.width, 0);
    const totalSpan = last.maxX - first.minX;
    const gap = (totalSpan - totalContentW) / (sorted.length - 1);
    let cursorX = first.minX;
    sorted.forEach((mod, i) => {
      const box = boxes[i];
      if (i > 0 && i < sorted.length - 1) {
        const dx = cursorX - box.minX;
        updates.set(mod.id, { xMm: roundMm(mod.xMm + dx, 2), yMm: mod.yMm });
      }
      cursorX += box.width + gap;
    });
  } else {
    const totalContentH = boxes.reduce((sum, b) => sum + b.height, 0);
    const totalSpan = last.maxY - first.minY;
    const gap = (totalSpan - totalContentH) / (sorted.length - 1);
    let cursorY = first.minY;
    sorted.forEach((mod, i) => {
      const box = boxes[i];
      if (i > 0 && i < sorted.length - 1) {
        const dy = cursorY - box.minY;
        updates.set(mod.id, { xMm: mod.xMm, yMm: roundMm(mod.yMm + dy, 2) });
      }
      cursorY += box.height + gap;
    });
  }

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

export function computeFitZoom(
  boardWidthMm: number,
  boardHeightMm: number,
  viewportWidthPx: number,
  viewportHeightPx: number,
  stagePxPerMm: number,
  paddingPx = 56,
): number {
  const boardPxW = boardWidthMm * stagePxPerMm;
  const boardPxH = boardHeightMm * stagePxPerMm;
  const availW = Math.max(160, viewportWidthPx - paddingPx * 2);
  const availH = Math.max(160, viewportHeightPx - paddingPx * 2);
  const zoom = Math.min(availW / boardPxW, availH / boardPxH, 1.5);
  return Math.max(0.15, Math.round(zoom * 100) / 100);
}
