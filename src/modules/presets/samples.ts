import { getModuleDefinition, instantiateModule } from '@/modules';
import type { Board } from '@/schemas/board';
import type { ModuleInstance } from '@/schemas/module';
import type { Project, Template, Theme } from '@/schemas/project';
import { createId } from '@/utils/id';
import { BOARD_SIZE_PRESETS, type BoardSizePreset } from '@/utils/units';
import { BUILTIN_THEMES, cloneModulesWithNewIds } from './templates';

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
  name = '未命名模板项目',
  themePrompt = 'IP 形象展板排版设计',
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
  const clonedModules = cloneModulesWithNewIds(template.modules);
  const board: Board = {
    id: boardId,
    projectId,
    order: 0,
    title: `01 · ${template.name}`,
    role: template.name,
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
    name: projectName || `${template.name} · 新项目`,
    themePrompt: template.description,
    description: `基于「${template.name}」创建`,
    ipProfile: {
      characterName: projectName || '未命名角色',
      englishName: 'IP CHARACTER',
      identity: 'IP 形象设定',
      tagline: template.description,
      primaryColors: [
        theme.accentColor,
        theme.primaryColor,
        theme.backgroundColor,
      ],
    },
    masterAssetId: undefined,
    createdAt: now,
    updatedAt: now,
    theme,
    boards: [board],
    activeBoardId: board.id,
  };
}

/**
 * Rich 5-board sample project ("模板示例 · 系列展板（模板1-5）")
 * ImageSlots strictly reference Asset IDs stored in IndexedDB `assets` table.
 */
export function createSampleSeriesProject(): Project {
  const now = Date.now();
  const projectId = 'proj_sample_series';
  const theme: Theme = {
    ...BUILTIN_THEMES[0],
    id: createId('theme'),
    name: '模板样式 1（默认）',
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
    title: '模板1 · IP 基础形象',
    role: '模板1',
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
    headerTitle: 'TEMPLATE 01 · IP SPECIFICATION',
    headerSubtitle: 'BOARD 01 · BASE CHARACTER & TURNAROUND',
    decorativeStyle: theme.decorativeStyle,
    modules: [
      modWithOverrides('char_hero', 12, 32, 136, 212, theme, 0),
      modWithOverrides('profile_card', 154, 32, 131, 102, theme, 1, (m) => ({
        ...m,
        slots: m.slots.map((s, i) =>
          s.type === 'text' && i === 0
            ? { ...s, text: '角色名称 / CHARACTER NAME' }
            : s.type === 'text' && i === 1
              ? { ...s, text: '角色定位 / IP 形象设定' }
              : s,
        ),
      })),
      modWithOverrides('visual_primary_colors', 154, 140, 131, 52, theme, 2),
      modWithOverrides('narr_design_note', 154, 198, 131, 46, theme, 3),
      modWithOverrides('char_turnaround', 12, 250, 184, 102, theme, 4),
      modWithOverrides('char_proportion', 202, 250, 83, 102, theme, 5),
      modWithOverrides('char_details', 12, 358, 273, 50, theme, 6),
    ],
  };

  const board2: Board = {
    id: b2Id,
    projectId,
    order: 1,
    title: '模板2 · 表情与动作',
    role: '模板2',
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
      modWithOverrides('expr_stickers', 12, 32, 273, 148, theme, 0),
      modWithOverrides('char_dynamic', 12, 186, 128, 122, theme, 1),
      modWithOverrides('expr_poses', 146, 186, 139, 122, theme, 2),
      modWithOverrides('expr_actions', 12, 314, 273, 94, theme, 3),
    ],
  };

  const board3: Board = {
    id: b3Id,
    projectId,
    order: 2,
    title: '模板3 · 文创产品开发',
    role: '模板3',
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
      modWithOverrides('merch_products', 12, 32, 176, 134, theme, 0),
      modWithOverrides('merch_packaging', 194, 32, 91, 134, theme, 1),
      modWithOverrides('merch_badge', 12, 172, 87, 108, theme, 2),
      modWithOverrides('merch_keychain', 105, 172, 87, 108, theme, 3),
      modWithOverrides('merch_plush', 198, 172, 87, 108, theme, 4),
      modWithOverrides('merch_stationery', 12, 286, 134, 122, theme, 5),
      modWithOverrides('merch_apparel', 152, 286, 133, 122, theme, 6),
    ],
  };

  const board4: Board = {
    id: b4Id,
    projectId,
    order: 3,
    title: '模板4 · 品牌应用延展',
    role: '模板4',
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
      modWithOverrides('brand_poster', 12, 32, 126, 194, theme, 0),
      modWithOverrides('brand_identity', 144, 32, 141, 94, theme, 1),
      modWithOverrides('brand_social', 144, 132, 141, 94, theme, 2),
      modWithOverrides('brand_space', 12, 232, 162, 176, theme, 3),
      modWithOverrides('brand_product', 180, 232, 105, 176, theme, 4),
    ],
  };

  const board5: Board = {
    id: b5Id,
    projectId,
    order: 4,
    title: '模板5 · 背景与设计理念',
    role: '模板5',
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
      modWithOverrides('narr_elements', 12, 32, 273, 102, theme, 0),
      modWithOverrides('narr_culture_bg', 12, 140, 152, 118, theme, 1),
      modWithOverrides('narr_concept', 170, 140, 115, 56, theme, 2),
      modWithOverrides('visual_secondary_colors', 170, 202, 115, 56, theme, 3),
      modWithOverrides('narr_process', 12, 264, 273, 86, theme, 4),
      modWithOverrides('visual_typography', 12, 356, 273, 52, theme, 5),
    ],
  };

  return {
    id: projectId,
    name: '模板示例 · 系列展板（模板1-5）',
    themePrompt: 'IP 展板模板系列：模板1 基础形象、模板2 表情动作、模板3 文创衍生、模板4 品牌应用、模板5 背景理念',
    description: '五联系列模板示例（模板1 基础形象 / 模板2 表情动作 / 模板3 文创产品 / 模板4 品牌应用 / 模板5 背景理念）',
    ipProfile: {
      characterName: '示例角色',
      englishName: 'TEMPLATE IP',
      identity: 'IP 形象设定模板',
      tagline: '模块化 IP 形象展板标准排版示例',
      primaryColors: [
        theme.accentColor,
        theme.primaryColor,
        theme.backgroundColor,
      ],
    },
    masterAssetId: undefined,
    createdAt: now - 3600_000,
    updatedAt: now - 120_000,
    theme,
    boards: [board1, board2, board3, board4, board5],
    activeBoardId: board1.id,
  };
}
