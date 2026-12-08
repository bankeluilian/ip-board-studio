import { getModuleDefinition, instantiateModule } from '@/modules';
import type { Board } from '@/schemas/board';
import type { ImageFit, MaskShape, ModuleInstance } from '@/schemas/module';
import type { Template, TemplateCategory, Theme } from '@/schemas/project';
import { createId } from '@/utils/id';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  '杂志编辑式',
  '模块网格式',
  '主视觉中心式',
  '不对称自由式',
  '国潮风',
  '手绘风',
  '科技风',
  '极简风',
];

export const BUILTIN_THEMES: Theme[] = [
  {
    id: 'theme_studio_warm',
    name: '模板样式 1（默认）',
    backgroundColor: '#FAF8F4',
    surfaceColor: '#FFFFFF',
    borderColor: '#DFDDD5',
    primaryColor: '#1F2124',
    accentColor: '#D46B2C',
    textColor: '#2B2D31',
    mutedTextColor: '#6E7178',
    titleFont: 'PingFang SC',
    bodyFont: 'PingFang SC',
    titleStyle: 'bar',
    decorativeStyle: 'editorial-lines',
    borderRadiusMm: 2,
    borderWidthMm: 0.35,
  },
  {
    id: 'theme_guochao',
    name: '模板样式 2',
    backgroundColor: '#F5EFE4',
    surfaceColor: '#FCF9F2',
    borderColor: '#D4B996',
    primaryColor: '#26201D',
    accentColor: '#B8432E',
    textColor: '#362E29',
    mutedTextColor: '#756658',
    titleFont: 'PingFang SC',
    bodyFont: 'PingFang SC',
    titleStyle: 'underline',
    decorativeStyle: 'guochao-frame',
    borderRadiusMm: 1,
    borderWidthMm: 0.45,
  },
  {
    id: 'theme_tech',
    name: '模板样式 3',
    backgroundColor: '#F1F4F7',
    surfaceColor: '#FFFFFF',
    borderColor: '#CFD6DF',
    primaryColor: '#17202A',
    accentColor: '#356D9E',
    textColor: '#24303D',
    mutedTextColor: '#657485',
    titleFont: 'Inter',
    bodyFont: 'PingFang SC',
    titleStyle: 'pill',
    decorativeStyle: 'tech-grid',
    borderRadiusMm: 1.5,
    borderWidthMm: 0.35,
  },
  {
    id: 'theme_sketch',
    name: '模板样式 4',
    backgroundColor: '#F7F3EA',
    surfaceColor: '#FFFDF8',
    borderColor: '#D8CEBE',
    primaryColor: '#2E2A25',
    accentColor: '#C96D3B',
    textColor: '#3B3630',
    mutedTextColor: '#7A7267',
    titleFont: 'PingFang SC',
    bodyFont: 'PingFang SC',
    titleStyle: 'minimal',
    decorativeStyle: 'corner-ticks',
    borderRadiusMm: 3,
    borderWidthMm: 0.4,
  },
  {
    id: 'theme_minimal',
    name: '模板样式 5',
    backgroundColor: '#FAFAFA',
    surfaceColor: '#FFFFFF',
    borderColor: '#E4E4E4',
    primaryColor: '#161616',
    accentColor: '#D46B2C',
    textColor: '#262626',
    mutedTextColor: '#737373',
    titleFont: 'Inter',
    bodyFont: 'PingFang SC',
    titleStyle: 'minimal',
    decorativeStyle: 'none',
    borderRadiusMm: 0.5,
    borderWidthMm: 0.3,
  },
  {
    id: 'theme_blindbox_matte',
    name: '模板样式 6',
    backgroundColor: '#F4F2EE',
    surfaceColor: '#FFFFFF',
    borderColor: '#DED9D0',
    primaryColor: '#242529',
    accentColor: '#D97B48',
    textColor: '#34363B',
    mutedTextColor: '#787B82',
    titleFont: 'Inter',
    bodyFont: 'PingFang SC',
    titleStyle: 'pill',
    decorativeStyle: 'corner-ticks',
    borderRadiusMm: 4.5,
    borderWidthMm: 0.4,
  },
  {
    id: 'theme_anime_cel',
    name: '模板样式 7',
    backgroundColor: '#F8F7FA',
    surfaceColor: '#FFFFFF',
    borderColor: '#DFDCE6',
    primaryColor: '#232030',
    accentColor: '#5B6AB0',
    textColor: '#302D3D',
    mutedTextColor: '#726F80',
    titleFont: 'PingFang SC',
    bodyFont: 'PingFang SC',
    titleStyle: 'bar',
    decorativeStyle: 'editorial-lines',
    borderRadiusMm: 2.5,
    borderWidthMm: 0.35,
  },
  {
    id: 'theme_y2k_acid',
    name: '模板样式 8',
    backgroundColor: '#EFF2EC',
    surfaceColor: '#FAFBF8',
    borderColor: '#C9D1C4',
    primaryColor: '#181C19',
    accentColor: '#5C8241',
    textColor: '#232824',
    mutedTextColor: '#666E67',
    titleFont: 'monospace',
    bodyFont: 'PingFang SC',
    titleStyle: 'pill',
    decorativeStyle: 'tech-grid',
    borderRadiusMm: 1,
    borderWidthMm: 0.45,
  },
  {
    id: 'theme_guochao_tea',
    name: '模板样式 9',
    backgroundColor: '#F5F6EC',
    surfaceColor: '#FCFDF8',
    borderColor: '#C5D5BA',
    primaryColor: '#2F422D',
    accentColor: '#6BA96B',
    textColor: '#334131',
    mutedTextColor: '#6E7B68',
    titleFont: 'PingFang SC',
    bodyFont: 'PingFang SC',
    titleStyle: 'pill',
    decorativeStyle: 'guochao-frame',
    borderRadiusMm: 2.5,
    borderWidthMm: 0.4,
  },
];

export const DEFAULT_THEME: Theme = BUILTIN_THEMES[0];

/**
 * Apply a theme token set consistently to a board background, border decoration,
 * module cards, and module text slots.
 */
export function applyThemeToBoard(board: Board, theme: Theme): Board {
  return {
    ...board,
    backgroundColor: theme.backgroundColor,
    decorativeStyle: theme.decorativeStyle,
    modules: board.modules.map((m) => ({
      ...m,
      style: {
        ...m.style,
        backgroundColor: theme.surfaceColor,
        borderColor: theme.borderColor,
        borderRadiusMm: theme.borderRadiusMm,
        borderWidthMm: theme.borderWidthMm,
        titleColor: theme.primaryColor,
        titleFontFamily: theme.titleFont,
        accentColor: theme.accentColor,
        headerStyle: theme.titleStyle,
      },
      slots: m.slots.map((s) =>
        s.type === 'text'
          ? {
              ...s,
              fontFamily: theme.bodyFont,
              color:
                s.color === '#5A5D64' || s.color === '#6E7178'
                  ? theme.mutedTextColor
                  : theme.textColor,
            }
          : s,
      ),
    })),
  };
}

function makePlaceholderImgSlot(
  label: string,
  fit: ImageFit = 'contain',
  maskShape: MaskShape = 'none',
) {
  return {
    id: createId('slot'),
    type: 'image' as const,
    label,
    fit,
    maskShape,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    cropX: 0,
    cropY: 0,
    cropWidth: 1,
    cropHeight: 1,
    opacity: 1,
    placeholderHint: `上传或拖入${label}`,
  };
}

function makeTextSlot(
  label: string,
  text: string,
  theme: Theme,
  opts: {
    fontSizePt?: number;
    fontWeight?: '400' | '500' | '600' | '700';
    align?: 'left' | 'center' | 'right';
    color?: string;
    lineHeight?: number;
  } = {},
) {
  return {
    id: createId('slot'),
    type: 'text' as const,
    label,
    text,
    fontFamily: theme.bodyFont,
    fontSizePt: opts.fontSizePt ?? 8.5,
    fontWeight: opts.fontWeight ?? '400',
    color: opts.color ?? theme.textColor,
    lineHeight: opts.lineHeight ?? 1.4,
    letterSpacing: 0,
    align: opts.align ?? 'left',
  };
}

function buildTemplate1PanoramaModules(theme: Theme): ModuleInstance[] {
  const titleBarBase = place('custom_title', 10, 10, 128, 70, theme, 0, 'IP 主题主标题横幅');
  const footerBarBase = place('custom_title', 10, 396, 277, 14, theme, 12, '底部主题标语');

  return [
    // Band 1 Left: Hero Poster Title Lockup
    {
      ...titleBarBase,
      showHeader: false,
      showSlotLabels: false,
      internalPaddingMm: 4,
      internalGapMm: 2,
      internalLayout: 'stack',
      slots: [
        makeTextSlot('IP 主标题', 'IP 形象主标题', theme, {
          fontSizePt: 22,
          fontWeight: '700',
          color: theme.primaryColor,
          lineHeight: 1.15,
        }),
        makeTextSlot(
          '副标题与定位',
          'IP DESIGN SPECIFICATION · 副标题与项目定位说明\n核心定位 × 应用方向 × 视觉系统',
          theme,
          {
            fontSizePt: 8.5,
            fontWeight: '500',
            color: theme.mutedTextColor,
            lineHeight: 1.45,
          },
        ),
      ],
    },
    // Band 1 Right: Hero Character Banner Showcase
    {
      ...place('char_hero', 142, 10, 145, 70, theme, 1, '主视觉横幅立绘'),
      showHeader: false,
      showSlotLabels: false,
      internalPaddingMm: 2,
      internalLayout: 'single',
      slots: [makePlaceholderImgSlot('角色主视觉', 'cover')],
    },
    // Band 2 Left: 01 设计说明
    {
      ...place('narr_design_note', 10, 84, 72, 62, theme, 2, '01 · 设计说明'),
      showSlotLabels: false,
      internalPaddingMm: 3,
      internalGapMm: 1.5,
      internalLayout: 'stack',
      slots: [
        makeTextSlot(
          '设计说明正文',
          '请双击编辑设计说明：简要概括 IP 核心灵感来源、造型轮廓特征、色彩规划思路与适用传播场景说明。',
          theme,
          { fontSizePt: 7.4, lineHeight: 1.42 },
        ),
      ],
    },
    // Band 2 Center: 02 IP 基本信息
    {
      ...place('profile_card', 86, 84, 112, 62, theme, 3, '02 · IP 基本信息'),
      showSlotLabels: false,
      internalPaddingMm: 3,
      internalGapMm: 2.5,
      internalLayout: 'split-left-image',
      slots: [
        makePlaceholderImgSlot('角色半身头像', 'cover', 'circle'),
        makeTextSlot(
          '基本信息列表',
          '姓名：待填写角色名\n定位：IP 形象设定\n性格：核心性格关键词\n爱好：日常偏好与互动特征\n口号：角色代表性标语',
          theme,
          { fontSizePt: 7.4, lineHeight: 1.5 },
        ),
      ],
    },
    // Band 2 Right: 03 灵感来源 (6 circular motifs)
    {
      ...place('narr_elements', 202, 84, 85, 62, theme, 4, '03 · 灵感来源'),
      showSlotLabels: true,
      internalPaddingMm: 2.5,
      internalGapMm: 1.5,
      internalLayout: 'grid-3x2',
      slots: [
        makePlaceholderImgSlot('元素 01', 'cover', 'circle'),
        makePlaceholderImgSlot('元素 02', 'cover', 'circle'),
        makePlaceholderImgSlot('元素 03', 'cover', 'circle'),
        makePlaceholderImgSlot('元素 04', 'cover', 'circle'),
        makePlaceholderImgSlot('元素 05', 'cover', 'circle'),
        makePlaceholderImgSlot('元素 06', 'cover', 'circle'),
      ],
    },
    // Band 3 Left: 04 三视图
    {
      ...place('char_turnaround', 10, 150, 136, 72, theme, 5, '04 · 三视图 Three Views'),
      showSlotLabels: true,
      internalPaddingMm: 2.5,
      internalGapMm: 2,
      internalLayout: 'row-3',
      slots: [
        makePlaceholderImgSlot('正面视图', 'contain'),
        makePlaceholderImgSlot('侧面视图', 'contain'),
        makePlaceholderImgSlot('背面视图', 'contain'),
      ],
    },
    // Band 3 Right: 05 表情设计 (8 expressions in 4x2)
    {
      ...place('expr_stickers', 150, 150, 137, 72, theme, 6, '05 · 表情设计 Expression'),
      showSlotLabels: true,
      internalPaddingMm: 2.5,
      internalGapMm: 1.5,
      internalLayout: 'grid-4x2',
      slots: [
        makePlaceholderImgSlot('表情 01', 'contain'),
        makePlaceholderImgSlot('表情 02', 'contain'),
        makePlaceholderImgSlot('表情 03', 'contain'),
        makePlaceholderImgSlot('表情 04', 'contain'),
        makePlaceholderImgSlot('表情 05', 'contain'),
        makePlaceholderImgSlot('表情 06', 'contain'),
        makePlaceholderImgSlot('表情 07', 'contain'),
        makePlaceholderImgSlot('表情 08', 'contain'),
      ],
    },
    // Band 4 Left: 06 动作延展 (5 actions in row-5)
    {
      ...place('expr_actions', 10, 226, 154, 76, theme, 7, '06 · 动作延展 Action'),
      showSlotLabels: true,
      internalPaddingMm: 2.5,
      internalGapMm: 1.5,
      internalLayout: 'row-5',
      slots: [
        makePlaceholderImgSlot('动作 01', 'contain'),
        makePlaceholderImgSlot('动作 02', 'contain'),
        makePlaceholderImgSlot('动作 03', 'contain'),
        makePlaceholderImgSlot('动作 04', 'contain'),
        makePlaceholderImgSlot('动作 05', 'contain'),
      ],
    },
    // Band 4 Right Top: 07 配色方案 (5 neutral default swatches)
    {
      ...place('visual_primary_colors', 168, 226, 119, 40, theme, 8, '07 · 配色方案 Color'),
      showSlotLabels: true,
      internalPaddingMm: 2.5,
      internalGapMm: 1.5,
      internalLayout: 'swatch-row',
      slots: [
        { id: createId('slot'), type: 'swatch', label: '主色 01', hex: theme.primaryColor, name: '主色 01', ratioPct: 40 },
        { id: createId('slot'), type: 'swatch', label: '主色 02', hex: theme.accentColor, name: '主色 02', ratioPct: 25 },
        { id: createId('slot'), type: 'swatch', label: '辅色 03', hex: theme.mutedTextColor, name: '辅色 03', ratioPct: 15 },
        { id: createId('slot'), type: 'swatch', label: '辅色 04', hex: theme.borderColor, name: '辅色 04', ratioPct: 10 },
        { id: createId('slot'), type: 'swatch', label: '底色 05', hex: theme.backgroundColor, name: '底色 05', ratioPct: 10 },
      ],
    },
    // Band 4 Right Bottom: 纹样元素 (5 patterns in row-5)
    {
      ...place('visual_patterns', 168, 269, 119, 33, theme, 9, '纹样元素 Pattern'),
      showSlotLabels: true,
      internalPaddingMm: 2,
      internalGapMm: 1.2,
      internalLayout: 'row-5',
      slots: [
        makePlaceholderImgSlot('纹样 01', 'contain'),
        makePlaceholderImgSlot('纹样 02', 'contain'),
        makePlaceholderImgSlot('纹样 03', 'contain'),
        makePlaceholderImgSlot('纹样 04', 'contain'),
        makePlaceholderImgSlot('纹样 05', 'contain'),
      ],
    },
    // Band 5 Left: 08 场景插画 (1 panoramic hero + 3 strip scenes)
    {
      ...place('brand_space', 10, 306, 124, 86, theme, 10, '08 · 场景插画 Scene'),
      showSlotLabels: false,
      internalPaddingMm: 2.5,
      internalGapMm: 1.6,
      internalLayout: 'hero-strip',
      slots: [
        makePlaceholderImgSlot('主场景插画', 'cover'),
        makePlaceholderImgSlot('场景分镜 01', 'cover'),
        makePlaceholderImgSlot('场景分镜 02', 'cover'),
        makePlaceholderImgSlot('场景分镜 03', 'cover'),
      ],
    },
    // Band 5 Right: 09 衍生应用 (6 merch items with custom masks)
    {
      ...place('merch_products', 138, 306, 149, 86, theme, 11, '09 · 衍生应用 IP Application'),
      showSlotLabels: true,
      internalPaddingMm: 2.5,
      internalGapMm: 1.8,
      internalLayout: 'grid-3x2',
      slots: [
        makePlaceholderImgSlot('亚克力立牌', 'contain', 'rounded'),
        makePlaceholderImgSlot('钥匙扣挂件', 'contain', 'keychain-tag'),
        makePlaceholderImgSlot('圆形徽章', 'contain', 'circle'),
        makePlaceholderImgSlot('毛绒抱枕', 'contain', 'rounded'),
        makePlaceholderImgSlot('帆布袋', 'contain', 'rounded'),
        makePlaceholderImgSlot('包装礼盒', 'contain', 'rounded'),
      ],
    },
    // Band 6: Neutral Footer Tagline
    {
      ...footerBarBase,
      showHeader: false,
      showSlotLabels: false,
      internalPaddingMm: 2,
      internalLayout: 'single',
      slots: [
        makeTextSlot('页脚标语', '底部标语与项目署名 · DESIGN BOARD FOOTER', theme, {
          fontSizePt: 9.5,
          fontWeight: '600',
          align: 'center',
          color: theme.primaryColor,
        }),
      ],
    },
  ];
}

function place(
  defId: string,
  xMm: number,
  yMm: number,
  widthMm: number,
  heightMm: number,
  theme: Theme,
  zIndex: number,
  name?: string,
): ModuleInstance {
  const def = getModuleDefinition(defId);
  if (!def) {
    throw new Error(`Unknown module definition: ${defId}`);
  }
  return instantiateModule(def, xMm, yMm, theme, zIndex, {
    widthMm,
    heightMm,
    ...(name ? { name } : {}),
  });
}

export const BUILTIN_TEMPLATES: Template[] = [
  {
    id: 'tpl_guochao_tea_panorama',
    name: '模板1',
    category: '国潮风',
    description:
      'A3 竖版全案展板排版：顶部主标题与主视觉、01 设计说明、02 基本信息、03 元素矩阵、04 三视图、05 八格表情、06 五连动作、07 配色与纹样、08 场景插画及 09 衍生应用。',
    tags: ['A3 竖版', '01-09 全案', '模板1'],
    isBuiltIn: true,
    theme: DEFAULT_THEME,
    boardSizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    showBoardHeader: false,
    headerTitle: '模板1',
    headerSubtitle: 'IP DESIGN BOARD · TEMPLATE 01',
    createdAt: 1765000000000,
    modules: buildTemplate1PanoramaModules(DEFAULT_THEME),
  },
  {
    id: 'tpl_editorial_a3',
    name: '模板2',
    category: '杂志编辑式',
    description: '左侧高比重角色主视觉 + 右侧档案、三视图与色卡有序堆叠，适合参赛与作品集首张展板。',
    tags: ['A3 竖版', '主视觉+档案', '模板2'],
    isBuiltIn: true,
    theme: BUILTIN_THEMES[0],
    boardSizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    headerTitle: 'TEMPLATE 02',
    headerSubtitle: 'MODULAR IP DESIGN SPECIFICATION · 02',
    createdAt: 1765000000000,
    modules: [
      place('char_hero', 12, 32, 134, 214, BUILTIN_THEMES[0], 0),
      place('profile_card', 152, 32, 133, 98, BUILTIN_THEMES[0], 1),
      place('visual_primary_colors', 152, 136, 133, 52, BUILTIN_THEMES[0], 2),
      place('narr_design_note', 152, 194, 133, 52, BUILTIN_THEMES[0], 3),
      place('char_turnaround', 12, 252, 174, 96, BUILTIN_THEMES[0], 4),
      place('char_proportion', 192, 252, 93, 96, BUILTIN_THEMES[0], 5),
      place('expr_moods', 12, 354, 273, 54, BUILTIN_THEMES[0], 6),
    ],
  },
  {
    id: 'tpl_modular_grid',
    name: '模板3',
    category: '模块网格式',
    description: '严谨双栏/三栏等距网格划分，清晰呈现三视图、细节、表情与色彩规范。',
    tags: ['A3 竖版', '等距网格', '模板3'],
    isBuiltIn: true,
    theme: BUILTIN_THEMES[0],
    boardSizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    headerTitle: 'TEMPLATE 03',
    headerSubtitle: 'TURNAROUND · EXPRESSIONS · COLOR SYSTEM',
    createdAt: 1765000000000,
    modules: [
      place('char_turnaround', 12, 32, 180, 108, BUILTIN_THEMES[0], 0),
      place('profile_card', 198, 32, 87, 108, BUILTIN_THEMES[0], 1),
      place('expr_stickers', 12, 146, 154, 118, BUILTIN_THEMES[0], 2),
      place('char_details', 172, 146, 113, 118, BUILTIN_THEMES[0], 3),
      place('visual_primary_colors', 12, 270, 134, 62, BUILTIN_THEMES[0], 4),
      place('visual_secondary_colors', 151, 270, 134, 62, BUILTIN_THEMES[0], 5),
      place('merch_products', 12, 338, 134, 70, BUILTIN_THEMES[0], 6),
      place('brand_identity', 151, 338, 134, 70, BUILTIN_THEMES[0], 7),
    ],
  },
  {
    id: 'tpl_hero_center',
    name: '模板4',
    category: '主视觉中心式',
    description: '中央核心立绘统筹视觉焦点，左右翼分布档案与设计理念，底部横向排布衍生与三视图。',
    tags: ['A3 竖版', '中心焦点', '模板4'],
    isBuiltIn: true,
    theme: BUILTIN_THEMES[0],
    boardSizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    headerTitle: 'TEMPLATE 04',
    headerSubtitle: 'CORE SILHOUETTE & KEY VISUAL',
    createdAt: 1765000000000,
    modules: [
      place('profile_name', 12, 32, 70, 38, BUILTIN_THEMES[0], 0),
      place('profile_personality', 12, 76, 70, 72, BUILTIN_THEMES[0], 1),
      place('narr_concept', 12, 154, 70, 92, BUILTIN_THEMES[0], 2),
      place('char_hero', 88, 32, 121, 214, BUILTIN_THEMES[0], 3),
      place('visual_primary_colors', 215, 32, 70, 96, BUILTIN_THEMES[0], 4),
      place('char_details', 215, 134, 70, 112, BUILTIN_THEMES[0], 5),
      place('char_turnaround', 12, 254, 175, 92, BUILTIN_THEMES[0], 6),
      place('expr_poses', 193, 254, 92, 92, BUILTIN_THEMES[0], 7),
      place('narr_design_note', 12, 352, 273, 56, BUILTIN_THEMES[0], 8),
    ],
  },
  {
    id: 'tpl_asymmetric_free',
    name: '模板5',
    category: '不对称自由式',
    description: 'A3 横版错落节奏排布，打破均等格栅，兼顾动态姿势与文创品牌延展。',
    tags: ['A3 横版', '错落构图', '模板5'],
    isBuiltIn: true,
    theme: BUILTIN_THEMES[0],
    boardSizePreset: 'A3_LANDSCAPE',
    widthMm: 420,
    heightMm: 297,
    headerTitle: 'TEMPLATE 05',
    headerSubtitle: 'LANDSCAPE EXHIBITION LAYOUT · 420 × 297 MM',
    createdAt: 1765000000000,
    modules: [
      place('char_hero', 12, 32, 126, 200, BUILTIN_THEMES[0], 0),
      place('char_dynamic', 144, 32, 118, 132, BUILTIN_THEMES[0], 1),
      place('profile_story', 144, 170, 118, 62, BUILTIN_THEMES[0], 2),
      place('expr_stickers', 268, 32, 140, 116, BUILTIN_THEMES[0], 3),
      place('merch_products', 268, 154, 140, 130, BUILTIN_THEMES[0], 4),
      place('visual_primary_colors', 12, 238, 250, 46, BUILTIN_THEMES[0], 5),
    ],
  },
  {
    id: 'tpl_guochao',
    name: '模板6',
    category: '国潮风',
    description: '框线装饰与双栏骨架，突出文化背景、元素提取到角色应用的完整转译链路。',
    tags: ['国潮文旅', '元素提炼', '模板6'],
    isBuiltIn: true,
    theme: DEFAULT_THEME,
    boardSizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    headerTitle: 'TEMPLATE 06',
    headerSubtitle: 'CULTURAL HERITAGE & ELEMENT TRANSLATION',
    createdAt: 1765000000000,
    modules: [
      place('narr_elements', 12, 32, 273, 86, DEFAULT_THEME, 0),
      place('char_hero', 12, 124, 142, 186, DEFAULT_THEME, 1),
      place('narr_culture_bg', 160, 124, 125, 92, DEFAULT_THEME, 2),
      place('visual_patterns', 160, 222, 125, 88, DEFAULT_THEME, 3),
      place('visual_primary_colors', 12, 316, 136, 92, DEFAULT_THEME, 4),
      place('merch_packaging', 154, 316, 131, 92, DEFAULT_THEME, 5),
    ],
  },
  {
    id: 'tpl_sketch',
    name: '模板7',
    category: '手绘风',
    description: '手账设定排版结构，涵盖从草图到定稿、日常小故事与趣味表情变化。',
    tags: ['绘本手账', '设计过程', '模板7'],
    isBuiltIn: true,
    theme: DEFAULT_THEME,
    boardSizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    headerTitle: 'TEMPLATE 07',
    headerSubtitle: 'PROCESS · EXPRESSIONS · STORYTELLING',
    createdAt: 1765000000000,
    modules: [
      place('narr_process', 12, 32, 273, 82, DEFAULT_THEME, 0),
      place('char_dynamic', 12, 120, 128, 140, DEFAULT_THEME, 1),
      place('profile_hobbies', 146, 120, 139, 64, DEFAULT_THEME, 2),
      place('profile_story', 146, 190, 139, 70, DEFAULT_THEME, 3),
      place('expr_stickers', 12, 266, 166, 142, DEFAULT_THEME, 4),
      place('merch_plush', 184, 266, 101, 142, DEFAULT_THEME, 5),
    ],
  },
  {
    id: 'tpl_tech',
    name: '模板8',
    category: '科技风',
    description: '精密方格标尺底网与辅助线，适合潮玩手办、机甲、数字角色或智能硬件设定。',
    tags: ['科技潮玩', '三视图标尺', '模板8'],
    isBuiltIn: true,
    theme: DEFAULT_THEME,
    boardSizePreset: 'A3_PORTRAIT',
    widthMm: 297,
    heightMm: 420,
    headerTitle: 'TEMPLATE 08',
    headerSubtitle: 'ORTHOGRAPHIC PROPORTIONS & MATERIAL FINISH',
    createdAt: 1765000000000,
    modules: [
      place('char_turnaround', 12, 32, 185, 114, DEFAULT_THEME, 0),
      place('char_proportion', 203, 32, 82, 114, DEFAULT_THEME, 1),
      place('char_hero', 12, 152, 136, 164, DEFAULT_THEME, 2),
      place('char_details', 154, 152, 131, 82, DEFAULT_THEME, 3),
      place('visual_graphics', 154, 240, 131, 76, DEFAULT_THEME, 4),
      place('visual_typography', 12, 322, 136, 86, DEFAULT_THEME, 5),
      place('brand_product', 154, 322, 131, 86, DEFAULT_THEME, 6),
    ],
  },
  {
    id: 'tpl_minimal',
    name: '模板9',
    category: '极简风',
    description: '高留白比例、极细发丝边线，适合提案汇报单页与快速概念展示。',
    tags: ['A4 竖版', '高留白', '模板9'],
    isBuiltIn: true,
    theme: DEFAULT_THEME,
    boardSizePreset: 'A4_PORTRAIT',
    widthMm: 210,
    heightMm: 297,
    headerTitle: 'TEMPLATE 09',
    headerSubtitle: 'PROPOSAL SHEET · 210 × 297 MM',
    createdAt: 1765000000000,
    modules: [
      place('char_hero', 14, 30, 108, 158, DEFAULT_THEME, 0),
      place('profile_name', 128, 30, 68, 36, DEFAULT_THEME, 1),
      place('profile_identity', 128, 72, 68, 48, DEFAULT_THEME, 2),
      place('narr_concept', 128, 126, 68, 62, DEFAULT_THEME, 3),
      place('visual_primary_colors', 14, 194, 182, 46, DEFAULT_THEME, 4),
      place('narr_design_note', 14, 245, 182, 40, DEFAULT_THEME, 5),
    ],
  },
];

export function cloneModulesWithNewIds(modules: ModuleInstance[]): ModuleInstance[] {
  return modules.map((mod, idx) => ({
    ...mod,
    id: createId('mod'),
    zIndex: idx,
    slots: mod.slots.map((slot) => ({ ...slot, id: createId('slot') })),
  }));
}
