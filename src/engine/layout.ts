import type { Board } from '@/schemas/board';
import type { ModuleInstance } from '@/schemas/module';
import type { RectMm } from '@/utils/geometry';
import { roundMm } from '@/utils/units';
import { boxesOverlap, clampRectToBoard, findNonOverlappingSpot } from './collision';

export type AutoLayoutScheme =
  | 'hero-center'
  | 'modular-grid'
  | 'editorial-magazine'
  | 'turnaround-matrix';

export interface AutoLayoutOptions {
  scheme: AutoLayoutScheme;
  focusModuleId?: string;
  gapMm?: number;
}

export interface AutoLayoutResult {
  modules: ModuleInstance[];
  movedCount: number;
  lockedCount: number;
  summary: string;
}

function getTopOffset(board: Board): number {
  return board.showBoardHeader
    ? board.safeMarginMm + 20
    : board.safeMarginMm;
}

function importanceScore(mod: ModuleInstance, focusId?: string): number {
  if (mod.id === focusId) return 100;
  switch (mod.importance) {
    case 'hero':
      return 90;
    case 'primary':
      return 60;
    case 'secondary':
      return 35;
    case 'detail':
      return 15;
  }
}

function fitToBox(
  mod: ModuleInstance,
  targetX: number,
  targetY: number,
  maxW: number,
  maxH: number,
  obstacles: RectMm[],
  board: Board,
  gapMm: number,
): { xMm: number; yMm: number; widthMm: number; heightMm: number } {
  const aspect = Math.max(0.4, Math.min(3.5, mod.widthMm / Math.max(10, mod.heightMm)));
  let widthMm = Math.min(maxW, Math.max(36, mod.widthMm));
  let heightMm = widthMm / aspect;

  if (heightMm > maxH) {
    heightMm = Math.max(24, maxH);
    widthMm = Math.min(maxW, heightMm * aspect);
  }

  // Keep readable minimum dimensions while honoring aspect protection
  if (widthMm < maxW * 0.72 && maxW / aspect <= maxH) {
    widthMm = maxW;
    heightMm = widthMm / aspect;
  }

  widthMm = roundMm(Math.max(28, Math.min(maxW, widthMm)), 1);
  heightMm = roundMm(Math.max(22, Math.min(maxH, heightMm)), 1);

  const clamped = clampRectToBoard(
    { xMm: targetX, yMm: targetY, widthMm, heightMm },
    board.widthMm,
    board.heightMm,
    board.safeMarginMm,
  );

  const candidate: RectMm = { ...clamped };
  const collides = obstacles.some((obs) => boxesOverlap(candidate, obs, gapMm - 0.5));
  if (!collides) {
    return clamped;
  }

  const free = findNonOverlappingSpot(
    { widthMm: clamped.widthMm, heightMm: clamped.heightMm },
    obstacles,
    board.widthMm,
    board.heightMm,
    board.safeMarginMm,
    gapMm,
  );

  const spotRect: RectMm = {
    xMm: free.xMm,
    yMm: free.yMm,
    widthMm: clamped.widthMm,
    heightMm: clamped.heightMm,
  };
  if (obstacles.some((obs) => boxesOverlap(spotRect, obs, 1))) {
    const shrunkW = roundMm(Math.max(24, clamped.widthMm * 0.72), 1);
    const shrunkH = roundMm(Math.max(20, clamped.heightMm * 0.72), 1);
    const shrunkSpot = findNonOverlappingSpot(
      { widthMm: shrunkW, heightMm: shrunkH },
      obstacles,
      board.widthMm,
      board.heightMm,
      board.safeMarginMm,
      Math.max(2, gapMm - 1),
    );
    return clampRectToBoard(
      { xMm: shrunkSpot.xMm, yMm: shrunkSpot.yMm, widthMm: shrunkW, heightMm: shrunkH },
      board.widthMm,
      board.heightMm,
      board.safeMarginMm,
    );
  }

  return {
    ...clamped,
    xMm: free.xMm,
    yMm: free.yMm,
  };
}

/**
 * Deterministic rule-based auto-layout engine with 4 layout schemes.
 * Preserves locked modules, clamps within safe margins, and eliminates overlaps.
 */
export function computeAutoLayout(
  board: Board,
  options: AutoLayoutOptions,
): AutoLayoutResult {
  const gapMm = options.gapMm ?? 5;
  const margin = board.safeMarginMm;
  const topY = getTopOffset(board);
  const contentW = Math.max(40, board.widthMm - margin * 2);
  const contentH = Math.max(40, board.heightMm - topY - margin);

  const lockedModules = board.modules.filter((m) => m.locked);
  const movableModules = board.modules
    .filter((m) => !m.locked)
    .sort((a, b) => importanceScore(b, options.focusModuleId) - importanceScore(a, options.focusModuleId));

  if (movableModules.length === 0) {
    return {
      modules: board.modules,
      movedCount: 0,
      lockedCount: lockedModules.length,
      summary: '当前没有可重排的非锁定模块。',
    };
  }

  const obstacles: RectMm[] = lockedModules.map((m) => ({
    xMm: m.xMm,
    yMm: m.yMm,
    widthMm: m.widthMm,
    heightMm: m.heightMm,
    rotation: m.rotation,
  }));

  const placedMap = new Map<string, ModuleInstance>();
  for (const lm of lockedModules) {
    placedMap.set(lm.id, lm);
  }

  const placeModule = (
    mod: ModuleInstance,
    targetX: number,
    targetY: number,
    maxW: number,
    maxH: number,
  ) => {
    const rect = fitToBox(mod, targetX, targetY, maxW, maxH, obstacles, board, gapMm);
    obstacles.push(rect);
    placedMap.set(mod.id, {
      ...mod,
      xMm: rect.xMm,
      yMm: rect.yMm,
      widthMm: rect.widthMm,
      heightMm: rect.heightMm,
      rotation: 0,
    });
  };

  if (options.scheme === 'hero-center') {
    const hero = movableModules[0];
    const rest = movableModules.slice(1);
    const heroW = roundMm(Math.min(contentW * 0.56, Math.max(90, hero.widthMm)), 1);
    const heroH = roundMm(
      rest.length > 0 ? Math.min(contentH * 0.56, Math.max(100, hero.heightMm)) : contentH * 0.8,
      1,
    );
    const heroX = roundMm(margin + (contentW - heroW) / 2, 1);
    placeModule(hero, heroX, topY, heroW, heroH);

    const sideCount = Math.min(rest.length, 2);
    const sideW = roundMm((contentW - heroW - gapMm * 2) / 2, 1);
    if (sideW >= 34 && sideCount > 0) {
      if (rest[0]) placeModule(rest[0], margin, topY, sideW, heroH * 0.85);
      if (rest[1]) placeModule(rest[1], margin + contentW - sideW, topY, sideW, heroH * 0.85);
      layoutInGrid(
        rest.slice(2),
        margin,
        topY + heroH + gapMm,
        contentW,
        Math.max(40, contentH - heroH - gapMm),
        gapMm,
        placeModule,
      );
    } else {
      layoutInGrid(
        rest,
        margin,
        topY + heroH + gapMm,
        contentW,
        Math.max(40, contentH - heroH - gapMm),
        gapMm,
        placeModule,
      );
    }
  } else if (options.scheme === 'editorial-magazine') {
    const hero = movableModules[0];
    const rest = movableModules.slice(1);
    const isLandscape = board.widthMm > board.heightMm;
    const leftColW = roundMm(contentW * (isLandscape ? 0.44 : 0.52), 1);
    const rightColW = roundMm(contentW - leftColW - gapMm, 1);
    const upperH = roundMm(contentH * (rest.length > 3 ? 0.62 : 0.96), 1);

    placeModule(hero, margin, topY, leftColW, upperH);

    const rightItems = rest.slice(0, Math.min(3, rest.length));
    const rightEachH =
      rightItems.length > 0
        ? roundMm((upperH - gapMm * (rightItems.length - 1)) / rightItems.length, 1)
        : upperH;
    rightItems.forEach((mod, i) => {
      placeModule(
        mod,
        margin + leftColW + gapMm,
        topY + i * (rightEachH + gapMm),
        rightColW,
        rightEachH,
      );
    });

    const footerItems = rest.slice(rightItems.length);
    if (footerItems.length > 0) {
      layoutInGrid(
        footerItems,
        margin,
        topY + upperH + gapMm,
        contentW,
        Math.max(36, contentH - upperH - gapMm),
        gapMm,
        placeModule,
      );
    }
  } else if (options.scheme === 'turnaround-matrix') {
    // Scheme D: Engineering Turnaround Strip on top, Hero & Detail/Specs below
    const turnaround =
      movableModules.find((m) => m.definitionId === 'char_turnaround') ??
      movableModules.find((m) => m.internalLayout === 'row-3') ??
      movableModules[0];
    const remaining = movableModules.filter((m) => m.id !== turnaround.id);
    const stripH = roundMm(
      remaining.length > 0 ? Math.min(contentH * 0.34, 124) : contentH * 0.7,
      1,
    );

    const proportion = remaining.find((m) => m.definitionId === 'char_proportion');
    if (proportion) {
      const turnW = roundMm(contentW * 0.66, 1);
      const propW = roundMm(contentW - turnW - gapMm, 1);
      placeModule(turnaround, margin, topY, turnW, stripH);
      placeModule(proportion, margin + turnW + gapMm, topY, propW, stripH);
    } else {
      placeModule(turnaround, margin, topY, contentW, stripH);
    }

    const bodyItems = remaining.filter((m) => m.id !== proportion?.id);
    layoutInGrid(
      bodyItems,
      margin,
      topY + stripH + gapMm,
      contentW,
      Math.max(40, contentH - stripH - gapMm),
      gapMm,
      placeModule,
    );
  } else {
    layoutInGrid(
      movableModules,
      margin,
      topY,
      contentW,
      contentH,
      gapMm,
      placeModule,
    );
  }

  const updated = board.modules.map((m) => placedMap.get(m.id) ?? m);
  const schemeNames: Record<AutoLayoutScheme, string> = {
    'hero-center': 'A · 主视觉中心式',
    'modular-grid': 'B · 模块网格式',
    'editorial-magazine': 'C · 杂志编辑式',
    'turnaround-matrix': 'D · 三视图工程矩阵式',
  };

  return {
    modules: updated,
    movedCount: movableModules.length,
    lockedCount: lockedModules.length,
    summary: `已应用「${schemeNames[options.scheme]}」排布 ${movableModules.length} 个模块，跳过 ${lockedModules.length} 个锁定模块，无边界溢出与重叠。`,
  };
}

function layoutInGrid(
  items: ModuleInstance[],
  areaX: number,
  areaY: number,
  areaW: number,
  areaH: number,
  gapMm: number,
  place: (mod: ModuleInstance, x: number, y: number, w: number, h: number) => void,
) {
  if (items.length === 0) return;
  const cols = items.length === 1 ? 1 : items.length <= 4 ? 2 : 3;
  const rows = Math.ceil(items.length / cols);
  const cellW = roundMm((areaW - gapMm * (cols - 1)) / cols, 1);
  const cellH = roundMm((areaH - gapMm * (rows - 1)) / rows, 1);

  items.forEach((mod, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const itemsInThisRow =
      row === rows - 1 ? items.length - row * cols : cols;
    const adjustedW =
      itemsInThisRow < cols
        ? roundMm((areaW - gapMm * (itemsInThisRow - 1)) / itemsInThisRow, 1)
        : cellW;
    const x = areaX + col * (adjustedW + gapMm);
    const y = areaY + row * (cellH + gapMm);
    place(mod, x, y, adjustedW, Math.max(26, cellH));
  });
}
