import { getModuleDefinition, instantiateModule } from '@/modules';
import type { Board } from '@/schemas/board';
import type { ModuleInstance } from '@/schemas/module';
import type { Project, Template, Theme } from '@/schemas/project';
import { createId } from '@/utils/id';
import { BOARD_SIZE_PRESETS, type BoardSizePreset } from '@/utils/units';
import { BUILTIN_THEMES, cloneModulesWithNewIds } from './templates';
import {
  modulesUseTeaTemplateAssets,
  scopeTeaAssetId,
} from './teaIllustrations';

function modWithOverrides(
  defId: string,
  xMm: number,
  yMm: number,
  widthMm: number,
  heightMm: number,
  theme: Theme,
  zIndex: number,
  patch?: (m: ModuleInstance) => ModuleInstance,
): ModuleInstance {
  const def = getModuleDefinition(defId);
  if (!def) throw new Error(`Missing definition: ${defId}`);
  const instance = instantiateModule(def, xMm, yMm, theme, zIndex, {
    widthMm,
    heightMm,
  });
  return patch ? patch(instance) : instance;
}

function bindImageAssets(
  mod: ModuleInstance,
  assetIds: string[],
  fit: 'contain' | 'cover' = 'contain',
): ModuleInstance {
  let idx = 0;
  return {
    ...mod,
    slots: mod.slots.map((s) =>
      s.type === 'image'
        ? { ...s, assetId: assetIds[idx++] ?? assetIds[0], fit }
        : s,
    ),
  };
}

export function createBlankBoard(
  projectId: string,
  order: number,
  theme: Theme,
  options: {
    title?: string;
    role?: string;
    sizePreset?: BoardSizePreset;
    widthMm?: number;
    heightMm?: number;
  } = {},
): Board {
  const preset = options.sizePreset ?? 'A3_PORTRAIT';
  const spec = BOARD_SIZE_PRESETS[preset];
  return {
    id: createId('board'),
    projectId,
    order,
    title: options.title ?? `展板 0${order + 1}`,
    role: options.role ?? 'IP 专题展板',
    sizePreset: preset,
    widthMm: options.widthMm ?? spec.widthMm,
    heightMm: options.heightMm ?? spec.heightMm,
    dpi: 300,
    backgroundColor: theme.backgroundColor,
    safeMarginMm: 10,
    gridSpacingMm: 4,
    bleedMm: 0,
    showCropMarks: false,
    showGrid: true,
    showSafeMargin: true,
    snapEnabled: true,
    showBoardHeader: true,
    headerTitle: options.title ?? 'IP CHARACTER DESIGN BOARD',
    headerSubtitle: `MODULAR SERIES · BOARD 0${order + 1}`,
    decorativeStyle: theme.decorativeStyle,
    modules: [],
  };
}

export function createEmptyProject(
  name = '未命名 IP 展板项目',
  themePrompt = '原创文化 IP 形象设计',
  sizePreset: BoardSizePreset = 'A3_PORTRAIT',
): Project {
  const now = Date.now();
  const projectId = createId('proj');
  const theme = { ...BUILTIN_THEMES[0], id: createId('theme') };
  const firstBoard = createBlankBoard(projectId, 0, theme, {
    title: '01 · IP 基础形象',
    role: 'IP 基础形象',
    sizePreset,
  });

  firstBoard.modules = [
    modWithOverrides('char_hero', 14, 34, 140, 210, theme, 0),
    modWithOverrides('profile_card', 160, 34, 123, 108, theme, 1),
    modWithOverrides('visual_primary_colors', 160, 148, 123, 62, theme, 2),
  ];

  return {
    id: projectId,
    name,
    themePrompt,
    description: `${themePrompt} — 模块化 IP 展板工程文件`,
    ipProfile: {
      characterName: name,
      englishName: 'ORIGINAL IP',
      identity: themePrompt,
      tagline: '以模块化规范系统化呈现 IP 设定与文创应用',
      primaryColors: [theme.accentColor, theme.primaryColor, theme.backgroundColor],
    },
    createdAt: now,
    updatedAt: now,
    theme,
    boards: [firstBoard],
    activeBoardId: firstBoard.id,
  };
}

export function createProjectFromTemplate(
  template: Template,
  projectName?: string,
): Project {
  const now = Date.now();
  const projectId = createId('proj');
  const theme = { ...template.theme, id: createId('theme') };
  const boardId = createId('board');
  const isTeaTemplate = template.id === 'tpl_guochao_tea_panorama';
  const usesTeaAssets = modulesUseTeaTemplateAssets(template.modules);
  const clonedModules = cloneModulesWithNewIds(template.modules).map((m) => ({
    ...m,
    slots: m.slots.map((s) =>
      s.type === 'image' && s.assetId
        ? { ...s, assetId: scopeTeaAssetId(projectId, s.assetId) }
        : s,
    ),
  }));
  const board: Board = {
    id: boardId,
    projectId,
    order: 0,
    title: isTeaTemplate
      ? '01 · 茶灵小芽全案'
      : '01 · ' + template.name.split('·')[0].trim(),
    role: template.category,
    sizePreset: template.boardSizePreset,
    widthMm: template.widthMm,
    heightMm: template.heightMm,
    dpi: 300,
    backgroundColor: theme.backgroundColor,
    safeMarginMm: 10,
    gridSpacingMm: 4,
    bleedMm: 0,
    showCropMarks: false,
    showGrid: true,
    showSafeMargin: true,
    snapEnabled: true,
    showBoardHeader: template.showBoardHeader ?? true,
    headerTitle: template.headerTitle,
    headerSubtitle: template.headerSubtitle,
    decorativeStyle: theme.decorativeStyle,
    modules: clonedModules,
  };

  return {
    id: projectId,
    name: projectName || `${template.name.split('·')[0].trim()} · 新项目`,
    themePrompt: template.description,
    description: `基于「${template.name}」创建`,
    ipProfile: isTeaTemplate
      ? {
          characterName: projectName || '茶灵小芽',
          englishName: 'CHA LING XIAOYA',
          identity: '原创茶文化 IP 形象 / 乡村文旅推广大使',
          tagline: '以一叶茶芽 · 传千年茶香',
          primaryColors: ['#6BA96B', '#B9D98A', '#F8F4E9'],
        }
      : {
          characterName: projectName || '新 IP 角色',
          englishName: 'IP CHARACTER',
          identity: template.category,
          tagline: template.description,
          primaryColors: [
            theme.accentColor,
            theme.primaryColor,
            theme.backgroundColor,
          ],
        },
    masterAssetId: usesTeaAssets
      ? scopeTeaAssetId(projectId, 'asset_tea_hero')
      : undefined,
    createdAt: now,
    updatedAt: now,
    theme,
    boards: [board],
    activeBoardId: board.id,
  };
}

/**
 * Rich 5-board sample project ("朱子文化少年IP「小晦翁」")
 * ImageSlots strictly reference Asset IDs stored in IndexedDB `assets` table.
 */
export function createSampleSeriesProject(): Project {
  const now = Date.now();
  const projectId = 'proj_sample_huiweng';
  const theme: Theme = {
    ...BUILTIN_THEMES[0],
    id: createId('theme'),
    name: '朱子书院 · 暖灰赤陶规范',
  };

  const b1Id = createId('board');
  const b2Id = createId('board');
  const b3Id = createId('board');
  const b4Id = createId('board');
  const b5Id = createId('board');

  const board1: Board = {
    id: b1Id,
    projectId,
    order: 0,
    title: '01 · IP 基础形象',
    role: 'IP 基础形象',
    sizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    dpi: 300,
    backgroundColor: theme.backgroundColor,
    safeMarginMm: 10,
    gridSpacingMm: 4,
    bleedMm: 0,
    showCropMarks: false,
    showGrid: true,
    showSafeMargin: true,
    snapEnabled: true,
    showBoardHeader: true,
    headerTitle: '小晦翁 · XIAO HUIWENG IP SPECIFICATION',
    headerSubtitle: 'BOARD 01 · BASE CHARACTER & TURNAROUND',
    decorativeStyle: theme.decorativeStyle,
    modules: [
      modWithOverrides('char_hero', 12, 32, 136, 212, theme, 0, (m) =>
        bindImageAssets(m, ['asset_sample_hero'], 'contain'),
      ),
      modWithOverrides('profile_card', 154, 32, 131, 102, theme, 1, (m) => ({
        ...m,
        slots: m.slots.map((s, i) =>
          s.type === 'text' && i === 0
            ? { ...s, text: '小晦翁 · XIAO HUIWENG' }
            : s.type === 'text' && i === 1
              ? { ...s, text: '书院文化守护少年 / 非遗文创大使' }
              : s,
        ),
      })),
      modWithOverrides('visual_primary_colors', 154, 140, 131, 52, theme, 2),
      modWithOverrides('narr_design_note', 154, 198, 131, 46, theme, 3),
      modWithOverrides('char_turnaround', 12, 250, 184, 102, theme, 4, (m) =>
        bindImageAssets(
          m,
          ['asset_sample_turn_f', 'asset_sample_turn_s', 'asset_sample_turn_b'],
          'contain',
        ),
      ),
      modWithOverrides('char_proportion', 202, 250, 83, 102, theme, 5, (m) =>
        bindImageAssets(m, ['asset_sample_turn_f'], 'contain'),
      ),
      modWithOverrides('char_details', 12, 358, 273, 50, theme, 6, (m) =>
        bindImageAssets(
          m,
          ['asset_sample_det_head', 'asset_sample_det_fabric', 'asset_sample_det_prop'],
          'cover',
        ),
      ),
    ],
  };

  const board2: Board = {
    id: b2Id,
    projectId,
    order: 1,
    title: '02 · 角色表情与动作',
    role: '角色表情与动作',
    sizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    dpi: 300,
    backgroundColor: theme.backgroundColor,
    safeMarginMm: 10,
    gridSpacingMm: 4,
    bleedMm: 0,
    showCropMarks: false,
    showGrid: true,
    showSafeMargin: true,
    snapEnabled: true,
    showBoardHeader: true,
    headerTitle: 'EXPRESSIONS & DYNAMIC POSES',
    headerSubtitle: 'BOARD 02 · STICKERS · ACTIONS · MOOD VARIATIONS',
    decorativeStyle: theme.decorativeStyle,
    modules: [
      modWithOverrides('expr_stickers', 12, 32, 273, 148, theme, 0, (m) =>
        bindImageAssets(
          m,
          [
            'asset_sample_st_1',
            'asset_sample_st_2',
            'asset_sample_st_3',
            'asset_sample_st_4',
            'asset_sample_st_5',
            'asset_sample_st_6',
          ],
          'contain',
        ),
      ),
      modWithOverrides('char_dynamic', 12, 186, 128, 122, theme, 1, (m) =>
        bindImageAssets(m, ['asset_sample_hero'], 'contain'),
      ),
      modWithOverrides('expr_poses', 146, 186, 139, 122, theme, 2, (m) =>
        bindImageAssets(
          m,
          [
            'asset_sample_turn_f',
            'asset_sample_turn_s',
            'asset_sample_st_2',
            'asset_sample_st_4',
          ],
          'contain',
        ),
      ),
      modWithOverrides('expr_actions', 12, 314, 273, 94, theme, 3, (m) =>
        bindImageAssets(
          m,
          ['asset_sample_turn_f', 'asset_sample_hero', 'asset_sample_turn_s'],
          'contain',
        ),
      ),
    ],
  };

  const board3: Board = {
    id: b3Id,
    projectId,
    order: 2,
    title: '03 · 文创产品开发',
    role: '文创产品',
    sizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    dpi: 300,
    backgroundColor: theme.backgroundColor,
    safeMarginMm: 10,
    gridSpacingMm: 4,
    bleedMm: 0,
    showCropMarks: false,
    showGrid: true,
    showSafeMargin: true,
    snapEnabled: true,
    showBoardHeader: true,
    headerTitle: 'CULTURAL MERCHANDISE LINEUP',
    headerSubtitle: 'BOARD 03 · PACKAGING · BADGES · PLUSH & STATIONERY',
    decorativeStyle: theme.decorativeStyle,
    modules: [
      modWithOverrides('merch_products', 12, 32, 176, 134, theme, 0, (m) =>
        bindImageAssets(m, ['asset_sample_merch_prod'], 'cover'),
      ),
      modWithOverrides('merch_packaging', 194, 32, 91, 134, theme, 1, (m) =>
        bindImageAssets(m, ['asset_sample_merch_pkg'], 'cover'),
      ),
      modWithOverrides('merch_badge', 12, 172, 87, 108, theme, 2, (m) =>
        bindImageAssets(m, ['asset_sample_merch_badge'], 'cover'),
      ),
      modWithOverrides('merch_keychain', 105, 172, 87, 108, theme, 3, (m) =>
        bindImageAssets(m, ['asset_sample_merch_key'], 'cover'),
      ),
      modWithOverrides('merch_plush', 198, 172, 87, 108, theme, 4, (m) =>
        bindImageAssets(m, ['asset_sample_hero'], 'contain'),
      ),
      modWithOverrides('merch_stationery', 12, 286, 134, 122, theme, 5, (m) =>
        bindImageAssets(m, ['asset_sample_det_prop'], 'cover'),
      ),
      modWithOverrides('merch_apparel', 152, 286, 133, 122, theme, 6, (m) =>
        bindImageAssets(m, ['asset_sample_det_fabric'], 'cover'),
      ),
    ],
  };

  const board4: Board = {
    id: b4Id,
    projectId,
    order: 3,
    title: '04 · 品牌应用延展',
    role: '品牌应用',
    sizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    dpi: 300,
    backgroundColor: theme.backgroundColor,
    safeMarginMm: 10,
    gridSpacingMm: 4,
    bleedMm: 0,
    showCropMarks: false,
    showGrid: true,
    showSafeMargin: true,
    snapEnabled: true,
    showBoardHeader: true,
    headerTitle: 'BRAND & SPATIAL APPLICATIONS',
    headerSubtitle: 'BOARD 04 · POSTERS · VI SYSTEM · POP-UP EXHIBITION',
    decorativeStyle: theme.decorativeStyle,
    modules: [
      modWithOverrides('brand_poster', 12, 32, 126, 194, theme, 0, (m) =>
        bindImageAssets(m, ['asset_sample_brand_poster'], 'cover'),
      ),
      modWithOverrides('brand_identity', 144, 32, 141, 94, theme, 1, (m) =>
        bindImageAssets(m, ['asset_sample_cul_3', 'asset_sample_merch_pkg'], 'cover'),
      ),
      modWithOverrides('brand_social', 144, 132, 141, 94, theme, 2, (m) =>
        bindImageAssets(m, ['asset_sample_st_1', 'asset_sample_brand_poster'], 'cover'),
      ),
      modWithOverrides('brand_space', 12, 232, 162, 176, theme, 3, (m) =>
        bindImageAssets(m, ['asset_sample_brand_space'], 'cover'),
      ),
      modWithOverrides('brand_product', 180, 232, 105, 176, theme, 4, (m) =>
        bindImageAssets(m, ['asset_sample_merch_prod'], 'cover'),
      ),
    ],
  };

  const board5: Board = {
    id: b5Id,
    projectId,
    order: 4,
    title: '05 · 文化背景与设计理念',
    role: '文化背景与设计理念',
    sizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    dpi: 300,
    backgroundColor: theme.backgroundColor,
    safeMarginMm: 10,
    gridSpacingMm: 4,
    bleedMm: 0,
    showCropMarks: false,
    showGrid: true,
    showSafeMargin: true,
    snapEnabled: true,
    showBoardHeader: true,
    headerTitle: 'CULTURAL NARRATIVE & PROCESS',
    headerSubtitle: 'BOARD 05 · HERITAGE EXTRACTION · CREATIVE RATIONALE',
    decorativeStyle: theme.decorativeStyle,
    modules: [
      modWithOverrides('narr_elements', 12, 32, 273, 102, theme, 0, (m) =>
        bindImageAssets(
          m,
          ['asset_sample_cul_1', 'asset_sample_cul_2', 'asset_sample_cul_3'],
          'cover',
        ),
      ),
      modWithOverrides('narr_culture_bg', 12, 140, 152, 118, theme, 1, (m) =>
        bindImageAssets(m, ['asset_sample_cul_1'], 'cover'),
      ),
      modWithOverrides('narr_concept', 170, 140, 115, 56, theme, 2),
      modWithOverrides('visual_secondary_colors', 170, 202, 115, 56, theme, 3),
      modWithOverrides('narr_process', 12, 264, 273, 86, theme, 4, (m) =>
        bindImageAssets(
          m,
          ['asset_sample_cul_2', 'asset_sample_turn_f', 'asset_sample_hero'],
          'contain',
        ),
      ),
      modWithOverrides('visual_typography', 12, 356, 273, 52, theme, 5),
    ],
  };

  return {
    id: projectId,
    name: '朱子文化少年 IP「小晦翁」系列展板',
    themePrompt: '朱子文化 IP 设计：书院少年「小晦翁」形象、表情、文创及文旅空间应用',
    description: '五联完整系列展板示例（基础形象 / 表情动作 / 文创产品 / 品牌应用 / 文化叙事）',
    ipProfile: {
      characterName: '小晦翁',
      englishName: 'XIAO HUIWENG',
      identity: '书院文化守护少年 / 非遗文创大使',
      tagline: '凝聚朱子书院飞檐与竹简印章元素，用当代潮玩语言传承格物致知精神',
      primaryColors: ['#D46B2C', '#263440', '#F3EDE2'],
    },
    masterAssetId: 'asset_sample_hero',
    createdAt: now - 3600_000,
    updatedAt: now - 120_000,
    theme,
    boards: [board1, board2, board3, board4, board5],
    activeBoardId: board1.id,
  };
}
