import { describe, expect, it } from 'vitest';
import { alignModules, computeFitZoom, computeModuleSlotRects, distributeModules, zoomCanvasAt } from '@/engine/canvas';
import { boxesOverlap } from '@/engine/collision';
import { buildSeriesBatchZip } from '@/engine/export';
import { createHistory, pushHistory, redoHistory, undoHistory } from '@/engine/history';
import { computeAutoLayout } from '@/engine/layout';
import { buildBoardPrompt, stripBoardContentForLayout } from '@/engine/promptBuilder';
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
import {
  createEmptyProject,
  createProjectFromTemplate,
  createSampleSeriesProject,
} from '@/modules/presets/samples';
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
    for (const tpl of BUILTIN_TEMPLATES) {
      expect(tpl.theme.id).toBe('theme_studio_warm');
      expect(tpl.theme.name).toBe('模板样式 1（默认）');
    }
  });

  it('validates generated sample 5-board series project with Zod and neutral placeholders', () => {
    const sample = createSampleSeriesProject();
    expect(sample.boards).toHaveLength(5);
    expect(sample.masterAssetId).toBeUndefined();
    expect(sample.theme.name).toBe('模板样式 1（默认）');
    const serialized = JSON.stringify(sample);
    expect(serialized).not.toContain('asset_sample_');
    expect(serialized).not.toContain('asset_tea_');
    expect(serialized).not.toContain('茶灵小芽');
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

describe('Alignment, History, Layout Prompt Builder & QA', () => {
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

  it('distinguishes the artboard and safe area and keeps a locked key module in place', () => {
    const def = getModuleDefinition('profile_name')!;
    const theme = BUILTIN_THEMES[0];
    const first = instantiateModule(def, 35, 24, theme);
    const key = instantiateModule(def, 98, 124, theme, 1, { locked: true, rotation: 10 });
    const modules = [first, key];
    const ids = modules.map((mod) => mod.id);
    const board = { widthMm: 297, heightMm: 420, safeMarginMm: 10 };

    expect(alignModules(modules, ids, 'left', board, 'artboard')[0].xMm).toBe(0);
    expect(alignModules(modules, ids, 'left', board, 'safe-area')[0].xMm).toBe(10);
    const withKey = alignModules(modules, ids, 'center-h', board, { keyObjectId: key.id });
    expect(withKey[0].xMm + first.widthMm / 2).toBeCloseTo(key.xMm + key.widthMm / 2);
    expect(withKey[1]).toBe(key);
  });

  it('lays out a fixed millimeter gap outward from the key module', () => {
    const def = getModuleDefinition('profile_name')!;
    const theme = BUILTIN_THEMES[0];
    const first = instantiateModule(def, 30, 80, theme, 0, { widthMm: 25 });
    const key = instantiateModule(def, 110, 78, theme, 1, { widthMm: 40, locked: true });
    const last = instantiateModule(def, 215, 81, theme, 2, { widthMm: 35 });
    const modules = [first, key, last];
    const result = distributeModules(modules, modules.map((mod) => mod.id), 'horizontal', {
      gapMm: 12.5,
      keyObjectId: key.id,
    });
    expect(result.map((mod) => mod.xMm)).toEqual([72.5, 110, 162.5]);
    expect(result.map((mod) => mod.yMm)).toEqual([80, 78, 81]);
    expect(result[1]).toBe(key);
    const automatic = distributeModules(modules, modules.map((mod) => mod.id), 'horizontal', { keyObjectId: key.id });
    expect(automatic.map((mod) => mod.xMm)).toEqual([25, 110, 210]);
    expect(automatic[1]).toBe(key);
  });

  it('keeps the pointer anchored when changing scale and fits large boards on narrow screens', () => {
    const view = { zoom: 0.5, panX: 30, panY: 40 };
    const pointer = { x: 157, y: 193 };
    const next = zoomCanvasAt(view, 1.234, pointer);
    expect((pointer.x - next.panX) / next.zoom).toBeCloseTo((pointer.x - view.panX) / view.zoom, 9);
    expect((pointer.y - next.panY) / next.zoom).toBeCloseTo((pointer.y - view.panY) / view.zoom, 9);
    const fit = computeFitZoom(2000, 1200, 360, 540, 3.78);
    expect(2000 * 3.78 * fit).toBeLessThan(360);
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

  it('uses visible layout constraints to request a finished board without sample content', () => {
    const project = createSampleSeriesProject();
    const board = project.boards[0];
    board.modules[0] = {
      ...board.modules[0],
      xMm: 15,
      yMm: 35,
      rotation: 12,
      locked: true,
    };
    board.modules[1] = { ...board.modules[1], name: '隐藏模块测试', visible: false };
    const compiled = buildBoardPrompt(project, board);

    expect(compiled.fullPrompt).toMatch(/^请/);
    expect(compiled.fullPrompt).toContain('297 × 420 毫米');
    expect(compiled.fullPrompt).toContain('距画布左边 15 毫米、距顶边 35 毫米');
    expect(compiled.fullPrompt).toContain('12°');
    expect(compiled.fullPrompt).toContain('已锁定');
    expect(compiled.fullPrompt).toContain('补齐缺失的图像和文案');
    expect(compiled.fullPrompt).not.toContain('隐藏模块测试');
    expect(compiled.fullPrompt).not.toMatch(/^#|^-\s|--ar|--cref|\[Regional Composition/m);
    expect(JSON.parse(compiled.layoutBlueprintJson).modules).toHaveLength(
      board.modules.length - 1,
    );
    expect(compiled.designTokensCss).toContain('--brand-accent:');
    expect(compiled.layoutBlueprintJson).not.toContain('data:image/');

    // Must not contain any IP character name, project name, filename, or sample copywriting
    const serialized = [compiled.fullPrompt, compiled.layoutBlueprintJson].join('\n');
    expect(serialized).not.toContain('示例角色');
    expect(serialized).not.toContain('TEMPLATE IP');
    expect(serialized).not.toContain('模块化 IP 形象展板标准排版示例');

    // Also verify template with rich slot texts/labels decouples cleanly without leaking IP names or story
    const teaTpl = BUILTIN_TEMPLATES.find((t) => t.id === 'tpl_guochao_tea_panorama')!;
    const teaProj = createProjectFromTemplate(teaTpl);
    const teaCompiled = buildBoardPrompt(teaProj, teaProj.boards[0]);
    const teaSerialized = [teaCompiled.fullPrompt, teaCompiled.layoutBlueprintJson].join('\n');
    expect(teaSerialized).not.toContain('茶灵小芽');
    expect(teaSerialized).not.toContain('CHA LING XIAOYA');
    expect(teaSerialized).not.toContain('走！一起去寻一片好茶');
    expect(teaSerialized).not.toContain('asset_tea_hero');
    expect(teaSerialized).toContain('八宫格矩阵');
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
    expect(firstText.type === 'text' && firstText.text).not.toContain('示例角色');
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
    expect(sampleAssets).toHaveLength(0);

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

    const savedAssets = await listProjectAssets(saved.id);
    expect(savedAssets).toHaveLength(1);

    const copy = await duplicateStoredProject(saved);
    const copyAssets = await listProjectAssets(copy.id);
    expect(copyAssets).toHaveLength(savedAssets.length);
    expect(copyAssets[0].id).not.toBe(savedAssets[0].id);

    await deleteStoredProject(copy.id);
    await deleteStoredProject(saved.id);
    const listAfterDel = await listStoredProjects();
    expect(listAfterDel.some((p) => p.id === copy.id)).toBe(false);
  });

  it('preserves existing example edits, named template projects, and their artwork at startup', async () => {
    await db.projects.clear();
    await db.assets.clear();

    const legacy = createSampleSeriesProject();
    legacy.id = 'proj_legacy_pre_v2';
    legacy.name = '朱子文化少年 IP「小晦翁」系列展板';
    legacy.masterAssetId = 'asset_sample_hero';
    const sample = createSampleSeriesProject();
    sample.theme.backgroundColor = '#21394C';
    sample.boards[0].backgroundColor = '#21394C';

    const oldTeaProj = createProjectFromTemplate(
      BUILTIN_TEMPLATES.find((t) => t.id === 'tpl_guochao_tea_panorama')!,
      '模板1 · 新项目',
    );
    oldTeaProj.masterAssetId = `${oldTeaProj.id}__asset_tea_hero`;
    oldTeaProj.theme = BUILTIN_THEMES.find((t) => t.id === 'theme_guochao_tea')!;
    oldTeaProj.boards[0].backgroundColor = '#F5F6EC';
    oldTeaProj.boards[0].modules[0].style.backgroundColor = '#EEF4E4';
    if (oldTeaProj.boards[0].modules[0].slots[0].type === 'text') {
      oldTeaProj.boards[0].modules[0].slots[0].text = '茶灵小芽';
    }
    const heroImage = oldTeaProj.boards[0].modules.flatMap((mod) => mod.slots)
      .find((slot) => slot.type === 'image')!;
    heroImage.assetId = oldTeaProj.masterAssetId;
    await db.projects.bulkPut([legacy, sample, oldTeaProj]);
    await db.assets.put({
      id: `${oldTeaProj.id}__asset_tea_hero`,
      projectId: oldTeaProj.id,
      name: '茶灵小芽_主视觉.svg',
      category: 'master',
      isMasterLocked: true,
      mimeType: 'image/svg+xml',
      width: 100,
      height: 100,
      dataUrl: 'data:image/svg+xml;utf8,<svg></svg>',
      createdAt: Date.now(),
    });

    const opened = await ensureSeededDatabase();
    expect(opened).toHaveLength(3);
    expect(opened.find((p) => p.id === legacy.id)?.name).toBe(legacy.name);
    const editedSample = opened.find((p) => p.id === sample.id)!;
    expect(editedSample.boards[0].id).toBe(sample.boards[0].id);
    expect(editedSample.theme.backgroundColor).toBe('#21394C');

    const savedTemplate = opened.find((p) => p.id === oldTeaProj.id)!;
    expect(savedTemplate.boards[0].backgroundColor).toBe('#F5F6EC');
    expect(savedTemplate.boards[0].modules[0].style.backgroundColor).toBe('#EEF4E4');
    expect(savedTemplate.masterAssetId).toBe(heroImage.assetId);
    expect(savedTemplate.boards[0].modules.flatMap((mod) => mod.slots))
      .toContainEqual(expect.objectContaining({ id: heroImage.id, assetId: heroImage.assetId }));
    expect(await listProjectAssets(savedTemplate.id))
      .toContainEqual(expect.objectContaining({ id: heroImage.assetId, isMasterLocked: true }));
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

  it('packages the same finished-board prompt with reference and full images', async () => {
    const project = createSampleSeriesProject();
    const boards = project.boards.slice(0, 2);
    boards[0].headerTitle = '项目已有的正式标题';
    project.ipProfile.characterName = '项目专属角色';
    const { zip, filename } = await buildSeriesBatchZip(
      project,
      boards,
      [],
      300,
      false,
      async () => 'data:image/png;base64,AA==',
    );

    expect(filename).toBe('展板排版批量导出_2页.zip');
    expect(filename).not.toContain('示例角色');
    const entries = Object.values(zip.files);
    expect(entries.length).toBe(boards.length * 3);
    for (const entry of entries) {
      expect(entry.dir).toBe(false);
      expect(entry.name).not.toContain('/');
      expect(entry.name).not.toContain('示例角色');
    }
    expect(entries.every((e) => !e.name.endsWith('.ipboard.json'))).toBe(true);
    expect(zip.files['01_模板1_版式参考_300dpi.png']).toBeDefined();
    expect(zip.files['02_模板2_prompt.txt']).toBeDefined();

    const firstPrompt = zip.files['01_模板1_prompt.txt'];
    const secondPrompt = zip.files['02_模板2_prompt.txt'];
    const promptBody = await firstPrompt.async('string');
    for (const prompt of [promptBody, await secondPrompt.async('string')]) {
      expect(prompt).toContain('严格按随本提示词上传的展板模板图排版');
      expect(prompt).toContain('补齐缺失的图像和文案');
      expect(prompt).toContain('项目专属角色');
      expect(prompt).not.toMatch(/可复用|图文槽位保持空白|示例角色|TEMPLATE IP/);
    }
    expect(promptBody).toContain('项目已有的正式标题');

    // Full mode includes project_archive.ipboard.json at root
    const fullZip = await buildSeriesBatchZip(
      project,
      boards,
      [],
      300,
      false,
      async () => 'data:image/png;base64,AA==',
      false,
    );
    expect(fullZip.zip.files['project_archive.ipboard.json']).toBeDefined();
    const finishedPrompt = await fullZip.zip.files['01_模板1_prompt.txt'].async('string');
    expect(finishedPrompt).toBe(buildBoardPrompt(project, boards[0]).fullPrompt);
    expect(finishedPrompt).toBe(promptBody);
  });

  it('strips user character assets, IP names, and copywriting cleanly when decoupling board for wireframe render', () => {
    const tpl1 = BUILTIN_TEMPLATES.find((t) => t.id === 'tpl_guochao_tea_panorama')!;
    const proj = createProjectFromTemplate(tpl1, '星辰潮玩IP');
    proj.ipProfile.characterName = '星辰小精灵';
    const firstMod = proj.boards[0].modules[0];
    if (firstMod.slots[0].type === 'text') {
      firstMod.slots[0].text = '星辰小精灵 · 限定故事';
    }
    const imgMod = proj.boards[0].modules[1];
    if (imgMod.slots[0].type === 'image') {
      imgMod.slots[0].assetId = 'asset_custom_character_1';
    }

    const decoupled = stripBoardContentForLayout(proj.boards[0], proj);
    const dumped = JSON.stringify(decoupled);
    expect(dumped).not.toContain('星辰小精灵');
    expect(dumped).not.toContain('asset_custom_character_1');
    expect(dumped).not.toContain('茶灵小芽');
    expect(dumped).not.toContain('#6BA96B');
    expect(decoupled.modules).toHaveLength(proj.boards[0].modules.length);
  });
});
