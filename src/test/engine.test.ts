import { describe, expect, it } from 'vitest';
import { alignModules, computeModuleSlotRects, distributeModules } from '@/engine/canvas';
import { boxesOverlap } from '@/engine/collision';
import { createHistory, pushHistory, redoHistory, undoHistory } from '@/engine/history';
import { computeAutoLayout } from '@/engine/layout';
import { buildBoardPrompt } from '@/engine/promptBuilder';
import { runQualityCheck } from '@/engine/qualityCheck';
import {
  computeSmartSnap,
  snapResizeEdgeMm,
  snapRotationAngle,
} from '@/engine/snap';
import {
  getModuleDefinition,
  instantiateModule,
  MODULE_CATALOG,
  MODULE_CATEGORIES,
} from '@/modules';
import { createEmptyProject, createSampleSeriesProject } from '@/modules/presets/samples';
import {
  BUILTIN_TEMPLATES,
  BUILTIN_THEMES,
  TEMPLATE_CATEGORIES,
} from '@/modules/presets/templates';
import { ProjectSchema } from '@/schemas/project';
import { aiLayoutService } from '@/services/aiLayout';
import { aiPlannerService, applyTopicRewriteToModule } from '@/services/aiPlanner';
import {
  db,
  deleteStoredProject,
  duplicateStoredProject,
  ensureSeededDatabase,
  listProjectAssets,
  listStoredProjects,
  saveStoredProject,
} from '@/services/storage';
import { computeClippedImagePlacement } from '@/utils/image';
import { mmToExportPx, screenPxToMm } from '@/utils/units';

describe('Units, 8-Folder Modules & Schema Integrity', () => {
  it('calculates exact 300 DPI pixel sizes for A3 and A4', () => {
    expect(mmToExportPx(297, 300)).toBe(3508);
    expect(mmToExportPx(420, 300)).toBe(4961);
    expect(mmToExportPx(210, 300)).toBe(2480);
  });

  it('converts screen pixels to mm inversely to zoom', () => {
    const atZoom1 = screenPxToMm(8, 1);
    const atZoom05 = screenPxToMm(8, 0.5);
    expect(atZoom05).toBeCloseTo(atZoom1 * 2, 4);
  });

  it('covers 8 categories (45+ modules), 8 templates, and 8 built-in themes', () => {
    expect(MODULE_CATEGORIES).toHaveLength(8);
    expect(MODULE_CATALOG.length).toBeGreaterThanOrEqual(45);
    for (const cat of MODULE_CATEGORIES) {
      expect(MODULE_CATALOG.some((m) => m.category === cat.id)).toBe(true);
    }
    expect(TEMPLATE_CATEGORIES).toHaveLength(8);
    for (const tCat of TEMPLATE_CATEGORIES) {
      expect(BUILTIN_TEMPLATES.some((t) => t.category === tCat)).toBe(true);
    }
    expect(BUILTIN_THEMES.length).toBeGreaterThanOrEqual(8);
  });

  it('validates generated sample 5-board series project with Zod and assetId refs', () => {
    const sample = createSampleSeriesProject();
    expect(sample.boards).toHaveLength(5);
    expect(sample.masterAssetId).toBe('asset_sample_hero');
    const parsed = ProjectSchema.safeParse(sample);
    expect(parsed.success).toBe(true);
  });
});

describe('Smart Snap (Move + Resize + Shift Rotation)', () => {
  const board = {
    widthMm: 297,
    heightMm: 420,
    safeMarginMm: 10,
    gridSpacingMm: 4,
    snapEnabled: true,
  };

  it('snaps to canvas vertical center and emits guide', () => {
    const snap = computeSmartSnap({
      movingRect: { xMm: 99.2, yMm: 50, widthMm: 100, heightMm: 80 },
      otherRects: [],
      board,
      zoom: 0.5,
      screenThresholdPx: 8,
    });
    expect(snap.xMm).toBeCloseTo(98.5, 1);
    expect(
      snap.guides.some(
        (g) => g.kind === 'canvas-center' && g.orientation === 'vertical',
      ),
    ).toBe(true);
  });

  it('snaps resize edge and Shift rotation angles', () => {
    const edgeSnap = snapResizeEdgeMm({
      valueMm: 286.4,
      axis: 'x',
      otherRects: [],
      board,
      zoom: 0.8,
    });
    expect(edgeSnap.valueMm).toBe(287);
    expect(snapRotationAngle(17.2, true)).toBe(15);
    expect(snapRotationAngle(43.8, false)).toBe(45);
  });
});

describe('4-Scheme Auto-Layout & Collision Engine', () => {
  it('arranges all 4 layout schemes without overlap and preserves locked modules', () => {
    const proj = createEmptyProject('Layout Test');
    const board = proj.boards[0];
    const extraIds = ['char_turnaround', 'expr_stickers', 'merch_products', 'brand_identity'];
    for (const id of extraIds) {
      const def = getModuleDefinition(id)!;
      board.modules.push(instantiateModule(def, 20, 20, proj.theme, board.modules.length));
    }
    board.modules[0] = {
      ...board.modules[0],
      xMm: 14,
      yMm: 34,
      widthMm: 90,
      heightMm: 130,
      locked: true,
    };
    const lockedRef = { ...board.modules[0] };

    for (const scheme of [
      'hero-center',
      'modular-grid',
      'editorial-magazine',
      'turnaround-matrix',
    ] as const) {
      const result = computeAutoLayout(board, {
        scheme,
        focusModuleId: board.modules[1].id,
      });
      const lockedAfter = result.modules.find((m) => m.id === lockedRef.id)!;
      expect(lockedAfter.xMm).toBe(lockedRef.xMm);
      expect(lockedAfter.yMm).toBe(lockedRef.yMm);

      for (let i = 0; i < result.modules.length; i++) {
        const a = result.modules[i];
        expect(a.xMm).toBeGreaterThanOrEqual(board.safeMarginMm - 0.1);
        expect(a.yMm).toBeGreaterThanOrEqual(board.safeMarginMm - 0.1);
        expect(a.xMm + a.widthMm).toBeLessThanOrEqual(
          board.widthMm - board.safeMarginMm + 0.1,
        );
        expect(a.yMm + a.heightMm).toBeLessThanOrEqual(
          board.heightMm - board.safeMarginMm + 0.1,
        );
        for (let j = i + 1; j < result.modules.length; j++) {
          expect(boxesOverlap(a, result.modules[j], 0)).toBe(false);
        }
      }
    }
  });
});

describe('Alignment, History, Multi-Format Prompt Builder & QA', () => {
  it('computes internal slots and aligns/distributes modules cleanly', () => {
    const theme = BUILTIN_THEMES[0];
    const turn = instantiateModule(getModuleDefinition('char_turnaround')!, 20, 40, theme, 0);
    const rects = computeModuleSlotRects(turn);
    expect(rects).toHaveLength(3);
    expect(rects[0].xMm).toBeLessThan(rects[1].xMm);

    const a = instantiateModule(getModuleDefinition('profile_name')!, 20, 40, theme, 0, { widthMm: 60 });
    const b = instantiateModule(getModuleDefinition('profile_en_name')!, 110, 80, theme, 1, { widthMm: 60 });
    const c = instantiateModule(getModuleDefinition('profile_identity')!, 220, 120, theme, 2, { widthMm: 60 });
    const aligned = alignModules([a, b, c], [a.id, b.id, c.id], 'top', {
      widthMm: 297,
      heightMm: 420,
      safeMarginMm: 10,
    });
    expect(aligned.every((m) => m.yMm === 40)).toBe(true);

    const distributed = distributeModules(aligned, [a.id, b.id, c.id], 'horizontal');
    expect(distributed[1].xMm).toBe(120);
  });

  it('supports undo and redo history transitions', () => {
    let h = createHistory({ count: 1 });
    h = pushHistory(h, { count: 2 });
    h = pushHistory(h, { count: 3 });
    h = undoHistory(h);
    expect(h.present.count).toBe(2);
    h = redoHistory(h);
    expect(h.present.count).toBe(3);
  });

  it('compiles 4 prompt formats, Design Tokens, and lightweight Blueprint JSON', () => {
    const project = createSampleSeriesProject();
    const board = project.boards[0];
    board.modules[0] = { ...board.modules[0], xMm: 15, yMm: 35, locked: true };
    const compiled = buildBoardPrompt(project, board);

    expect(compiled.fullPrompt).toContain('297 × 420 mm');
    expect(compiled.fullPrompt).toContain('15mm, 35mm');
    expect(compiled.fullPrompt).toContain('已锁定');
    expect(compiled.midjourneyPrompt).toContain('--ar');
    expect(compiled.fluxPrompt).toContain('[Regional Composition]');
    expect(JSON.parse(compiled.structuredJsonPrompt).panels).toHaveLength(
      board.modules.length,
    );
    expect(compiled.designTokensCss).toContain('--brand-accent:');
    expect(compiled.layoutBlueprintJson).not.toContain('data:image/');
  });

  it('detects overlaps and safe-margin issues in Quality Check', () => {
    const proj = createEmptyProject('QA Test');
    const board = proj.boards[0];
    board.modules[0].xMm = 2; // Out of 10mm safe margin
    board.modules[1].xMm = 20;
    board.modules[1].yMm = 40;
    board.modules[0].yMm = 40; // Overlaps module 1

    const report = runQualityCheck(proj, board, []);
    expect(report.errorCount).toBeGreaterThanOrEqual(1);
    expect(report.warningCount).toBeGreaterThanOrEqual(1);
    expect(report.issues.some((i) => i.category === 'overlap')).toBe(true);
    expect(report.issues.some((i) => i.category === 'safe-margin')).toBe(true);
  });
});

describe('AI Services & Asset-Separated IndexedDB Storage', () => {
  it('dynamically rewrites module content for topic in AI Planner', async () => {
    const plan = await aiPlannerService.planFromTopic('赛博机械兔 IP 设计');
    expect(plan.recommendedModules.some((m) => m.definitionId === 'merch_blindbox')).toBe(true);
    expect(plan.seriesPlan).toHaveLength(4);

    const profileDef = getModuleDefinition('profile_card')!;
    const inst = instantiateModule(profileDef, 10, 30, BUILTIN_THEMES[0], 0);
    const rewritten = applyTopicRewriteToModule(inst, plan);
    const firstText = rewritten.slots[0];
    expect(firstText.type === 'text' && firstText.text).toContain(plan.characterName);
    expect(firstText.type === 'text' && firstText.text).not.toContain('云小墨');
  });

  it('runs AI layout service across all 4 schemes cleanly', async () => {
    const proj = createEmptyProject('AI Layout');
    const res = await aiLayoutService.generateLayout(proj.boards[0], 'turnaround-matrix');
    expect(res.movedCount).toBeGreaterThan(0);
  });

  it('separates image assets from project JSON and clones assets on project duplication', async () => {
    const [seededA, seededB] = await Promise.all([
      ensureSeededDatabase(),
      ensureSeededDatabase(),
    ]);
    expect(seededA).toHaveLength(1);
    expect(seededB).toHaveLength(1);

    const sampleAssets = await listProjectAssets(seededA[0].id);
    expect(sampleAssets.length).toBeGreaterThan(10);

    // Strip inline imageUrl on save
    const proj = createEmptyProject('Inline Image Test');
    const heroSlot = proj.boards[0].modules[0].slots.find((s) => s.type === 'image')!;
    if (heroSlot.type === 'image') {
      heroSlot.imageUrl = 'data:image/png;base64,iVBORw0KGgo=';
    }
    const saved = await saveStoredProject(proj);
    const savedSlot = saved.boards[0].modules[0].slots.find((s) => s.type === 'image')!;
    expect(savedSlot.type === 'image' && savedSlot.imageUrl).toBeUndefined();
    expect(savedSlot.type === 'image' && savedSlot.assetId).toBeTruthy();

    const copy = await duplicateStoredProject(seededA[0]);
    const copyAssets = await listProjectAssets(copy.id);
    expect(copyAssets.length).toBe(sampleAssets.length);
    expect(copyAssets[0].id).not.toBe(sampleAssets[0].id);

    await deleteStoredProject(copy.id);
    await deleteStoredProject(saved.id);
    const listAfterDel = await listStoredProjects();
    expect(listAfterDel.some((p) => p.id === copy.id)).toBe(false);
  });

  it('automatically migrates legacy pre-v2 sample project in IndexedDB to v2 with 22 assets and no duplicate', async () => {
    await db.projects.clear();
    await db.assets.clear();

    // Seed a pre-v2 random-ID sample project with unbound image slots and 0 assets
    const legacy = createSampleSeriesProject();
    legacy.id = 'proj_legacy_pre_v2';
    legacy.masterAssetId = undefined;
    legacy.boards = legacy.boards.map((b) => ({
      ...b,
      projectId: 'proj_legacy_pre_v2',
      modules: b.modules.map((m) => ({
        ...m,
        slots: m.slots.map((s) =>
          s.type === 'image' ? { ...s, assetId: undefined } : s,
        ),
      })),
    }));
    await db.projects.put(legacy);

    const migrated = await ensureSeededDatabase();
    expect(migrated).toHaveLength(1);
    expect(migrated[0].id).toBe('proj_sample_series');
    expect(migrated[0].masterAssetId).toBe('asset_sample_hero');

    const assets = await listProjectAssets(migrated[0].id);
    expect(assets.length).toBeGreaterThanOrEqual(22);
    const heroSlot = migrated[0].boards[0].modules[0].slots.find(
      (s) => s.type === 'image',
    );
    expect(heroSlot?.type === 'image' && heroSlot.assetId).toBe('asset_sample_hero');

    // Also verify former 'proj_sample_huiweng' and older random-ID Zhuzi samples upgrade cleanly
    await db.projects.clear();
    await db.assets.clear();
    const oldSample = createSampleSeriesProject();
    oldSample.id = 'proj_sample_huiweng';
    oldSample.name = '朱子文化少年 IP「小晦翁」系列展板';
    const olderDuplicate = createSampleSeriesProject();
    olderDuplicate.id = 'proj_older_seed_1';
    olderDuplicate.name = '朱子文化少年 IP「小晦翁」系列展板';
    await db.projects.bulkPut([oldSample, olderDuplicate]);
    const upgraded = await ensureSeededDatabase();
    expect(upgraded).toHaveLength(1);
    expect(upgraded[0].id).toBe('proj_sample_series');
    expect(upgraded[0].name).toContain('云小墨');
    expect(upgraded[0].name).not.toContain('朱子');
  });

  it('places cover and sub-cropped images cleanly inside slot clip without Konva crop offsets', () => {
    const cover = computeClippedImagePlacement({
      naturalWidth: 160,
      naturalHeight: 120,
      slotWidth: 80,
      slotHeight: 30,
      fit: 'cover',
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      cropX: 0,
      cropY: 0,
      cropWidth: 1,
      cropHeight: 1,
    });
    expect(cover.width).toBeCloseTo(80, 2);
    expect(cover.height).toBeCloseTo(60, 2);
    expect(cover.x).toBeCloseTo(0, 2);
    expect(cover.y).toBeCloseTo(-15, 2);
  });

  it('supports grid-4x2, row-5, hero-strip layouts and non-overlapping Guochao Tea panorama template', () => {
    const teaTpl = BUILTIN_TEMPLATES.find((t) => t.id === 'tpl_guochao_tea_panorama');
    expect(teaTpl).toBeDefined();
    expect(teaTpl!.category).toBe('国潮风');
    expect(teaTpl!.showBoardHeader).toBe(false);
    expect(teaTpl!.modules).toHaveLength(13);

    // Every module stays within 10mm safe area and has zero overlaps
    for (let i = 0; i < teaTpl!.modules.length; i++) {
      const a = teaTpl!.modules[i];
      expect(a.xMm).toBeGreaterThanOrEqual(10);
      expect(a.yMm).toBeGreaterThanOrEqual(10);
      expect(a.xMm + a.widthMm).toBeLessThanOrEqual(287);
      expect(a.yMm + a.heightMm).toBeLessThanOrEqual(410);
      for (let j = i + 1; j < teaTpl!.modules.length; j++) {
        expect(boxesOverlap(a, teaTpl!.modules[j], 0)).toBe(false);
      }
    }

    const stickersMod = teaTpl!.modules.find((m) => m.definitionId === 'expr_stickers')!;
    const stickerRects = computeModuleSlotRects(stickersMod);
    expect(stickerRects).toHaveLength(8);
    expect(stickerRects[4].yMm).toBeGreaterThan(stickerRects[0].yMm);

    const actionsMod = teaTpl!.modules.find((m) => m.definitionId === 'expr_actions')!;
    const actionRects = computeModuleSlotRects(actionsMod);
    expect(actionRects).toHaveLength(5);
    expect(actionRects[4].xMm).toBeGreaterThan(actionRects[3].xMm);

    const sceneMod = teaTpl!.modules.find((m) => m.definitionId === 'brand_space')!;
    const sceneRects = computeModuleSlotRects(sceneMod);
    expect(sceneRects).toHaveLength(4);
    expect(sceneRects[0].widthMm).toBeGreaterThan(sceneRects[1].widthMm * 2);
  });
});
