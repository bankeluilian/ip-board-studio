import { getModuleDefinition } from '@/modules';
import type { Board, DecorativeStyle } from '@/schemas/board';
import type {
  HeaderStyle,
  ImageFit,
  InternalLayoutMode,
  MaskShape,
  ModuleInstance,
  ModuleSlot,
  TextAlign,
} from '@/schemas/module';
import type { Project } from '@/schemas/project';
import { roundMm } from '@/utils/units';
import { MODULE_HEADER_HEIGHT_MM } from './canvas';

export interface CompiledBoardPrompt {
  fullPrompt: string;
  designTokensJson: string;
  designTokensCss: string;
  layoutBlueprintJson: string;
}

const INTERNAL_LAYOUT_ZH: Record<InternalLayoutMode, string> = {
  single: '居中的单格布局',
  stack: '从上到下依次排列的布局',
  'row-2': '左右并排的等宽双栏',
  'row-3': '横向并排的等宽三栏',
  'row-5': '横向并排的五个等宽格子',
  'grid-2x2': '两列两行的四宫格矩阵',
  'grid-3x2': '三列两行的六宫格矩阵',
  'grid-4x2': '四列两行的八宫格矩阵',
  'hero-strip': '一张主图搭配一排三张缩略图的布局',
  'split-left-image': '左侧放图、右侧排文字的双栏布局',
  'split-top-image': '上方放图、下方排文字的布局',
  'profile-list': '从上到下逐行排列的档案列表',
  'swatch-row': '横排色卡，底部标注用色比例和色值',
};

const MASK_SHAPE_ZH: Record<MaskShape, string> = {
  none: '直角矩形',
  rounded: '圆角矩形',
  circle: '正圆形裁切',
  'badge-pin': '圆形徽章轮廓',
  'keychain-tag': '亚克力挂件吊牌轮廓',
};

const UNIVERSAL_VIEW_LABELS = new Set([
  '正面',
  '侧面',
  '背面',
  '正面视图',
  '侧面视图',
  '背面视图',
  '半身头像',
  '角色半身头像',
  '角色主视觉',
]);

/**
 * Remove IP character names, project names, and specific branding tokens so
 * exported layout prompts stay strictly IP-agnostic and decoupled.
 */
export function sanitizeLayoutText(
  raw: string,
  project?: Pick<Project, 'name' | 'ipProfile'>,
  fallback = '展板排版',
): string {
  const tokens = [
    project?.ipProfile.characterName ?? '',
    project?.ipProfile.englishName ?? '',
    project?.name ?? '',
    '茶灵小芽',
    'CHA LING XIAOYA',
    '云小墨',
    'YUN XIAOMO',
    '小晦翁',
    'XIAO HUIWENG',
    '示例角色',
    'TEMPLATE IP',
  ]
    .map((s) => s.trim())
    .filter((s) => s.length >= 2)
    .sort((a, b) => b.length - a.length);

  let cleaned = raw;
  for (const token of tokens) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(escaped, 'gi'), '');
  }
  cleaned = cleaned
    .replace(/[「」『』【】[\]()（）]+/g, (m) => (m.length > 2 ? '' : m))
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s·\-_:：/]+|[\s·\-_:：/]+$/g, '')
    .trim();

  return cleaned.length >= 2 ? cleaned : fallback;
}

function getPanelStructuralName(
  mod: ModuleInstance,
  project?: Pick<Project, 'name' | 'ipProfile'>,
): string {
  const def = getModuleDefinition(mod.definitionId);
  return sanitizeLayoutText(mod.name, project, def?.name ?? '展板功能区块');
}

function getGenericImageSlotRole(
  mod: ModuleInstance,
  slot: Extract<ModuleSlot, { type: 'image' }>,
  imageIndex: number,
  project?: Pick<Project, 'name' | 'ipProfile'>,
): string {
  const def = getModuleDefinition(mod.definitionId);
  const labelClean = sanitizeLayoutText(slot.label, project, '');

  if (labelClean.startsWith('正面')) return '正面视图位';
  if (labelClean.startsWith('侧面')) return '侧面视图位';
  if (labelClean.startsWith('背面')) return '背面视图位';
  if (UNIVERSAL_VIEW_LABELS.has(labelClean)) return labelClean;

  const defImgSlots = def?.slots.filter((s) => s.type === 'image') ?? [];
  const defSlot = defImgSlots[imageIndex];
  if (defSlot) {
    return sanitizeLayoutText(defSlot.label, project, `参考图槽 ${imageIndex + 1}`);
  }

  switch (mod.definitionId) {
    case 'expr_stickers':
      return `表情格子槽 ${imageIndex + 1}`;
    case 'expr_actions':
      return `动作姿态槽 ${imageIndex + 1}`;
    case 'narr_elements':
      return `灵感元素槽 ${imageIndex + 1}`;
    case 'visual_patterns':
      return `纹样切片槽 ${imageIndex + 1}`;
    case 'brand_space':
      return imageIndex === 0 ? '场景主视觉图槽' : `场景分镜槽 ${imageIndex}`;
    case 'merch_products':
      return `衍生样机槽 ${imageIndex + 1}`;
    default:
      return `${def?.name ?? '参考图'}槽位 ${imageIndex + 1}`;
  }
}

function getGenericTextSlotRole(
  mod: ModuleInstance,
  slot: Extract<ModuleSlot, { type: 'text' }>,
  textIndex: number,
  project?: Pick<Project, 'name' | 'ipProfile'>,
): string {
  const def = getModuleDefinition(mod.definitionId);
  const defTextSlots = def?.slots.filter((s) => s.type === 'text') ?? [];
  const defSlot = defTextSlots[textIndex];
  return sanitizeLayoutText(
    defSlot?.label ?? slot.label,
    project,
    `外接文案槽 ${textIndex + 1}`,
  );
}

/**
 * Strip bound character imagery, IP names, and sample copywriting from a Board
 * so PNG/PDF layout reference exports act purely as spatial wireframe guides.
 */
export function stripBoardContentForLayout(
  board: Board,
  project?: Pick<Project, 'name' | 'ipProfile'>,
): Board {
  return {
    ...board,
    title: sanitizeLayoutText(board.role || board.title, project, '展板排版'),
    role: sanitizeLayoutText(board.role, project, '展板排版'),
    headerTitle: '[外接顶栏主标题位]',
    headerSubtitle: 'EXTERNAL SUBTITLE PLACEHOLDER',
    modules: board.modules.map((mod) => {
      let imageIdx = 0;
      let textIdx = 0;
      let swatchIdx = 0;
      return {
        ...mod,
        name: getPanelStructuralName(mod, project),
        subtitle: undefined,
        slots: mod.slots.map((slot) => {
          if (slot.type === 'image') {
            const role = getGenericImageSlotRole(mod, slot, imageIdx++, project);
            return {
              ...slot,
              assetId: undefined,
              imageUrl: undefined,
              label: `外接图位 · ${role}`,
              caption: undefined,
            };
          }
          if (slot.type === 'text') {
            const role = getGenericTextSlotRole(mod, slot, textIdx++, project);
            return {
              ...slot,
              label: role,
              text: `[外接文案 · ${role}]`,
              color: '#5A606B',
            };
          }
          swatchIdx++;
          return {
            ...slot,
            label: `色卡 ${swatchIdx}`,
            name: `色卡 ${swatchIdx}`,
          };
        }),
      };
    }),
  };
}

const IMAGE_FIT_DESCRIPTION: Record<ImageFit, string> = {
  contain: '按原比例居中完整显示',
  cover: '等比例铺满图位，按需裁切边缘',
  fill: '拉伸至图位尺寸',
};

const TEXT_ALIGNMENT_DESCRIPTION: Record<TextAlign, string> = {
  left: '左对齐',
  center: '居中对齐',
  right: '右对齐',
};

const TITLE_STYLE_DESCRIPTION: Record<HeaderStyle, (accentColor: string) => string> = {
  bar: (accentColor) => `在标题左侧加 ${accentColor} 的竖条`,
  pill: (accentColor) => `把标题排在 ${accentColor} 的胶囊色块内`,
  underline: (accentColor) => `用 ${accentColor} 的底线分隔标题和内容`,
  minimal: () => '使用简洁的纯文字标题',
};

const DECORATION_DESCRIPTION: Record<DecorativeStyle, string> = {
  none: '留出干净的背景和页边。',
  'corner-ticks': '在版面角部使用细定位线。',
  'editorial-lines': '用杂志式细线划分区域。',
  'tech-grid': '用细网格与标尺线组织版面。',
  'guochao-frame': '在版面四周使用国潮细框线。',
};

function describeModuleHeader(mod: ModuleInstance): string {
  if (!mod.showHeader) {
    return '省去区块标题栏，内容从顶部内边距处直接排起。';
  }

  const { headerStyle, accentColor, titleColor, titleFontFamily, titleFontSizePt } = mod.style;
  const textColor = headerStyle === 'pill' ? '#FFFFFF' : titleColor;
  const titleStyle = TITLE_STYLE_DESCRIPTION[headerStyle](accentColor);
  return (
    `在区块顶部为外接标题留出 ${MODULE_HEADER_HEIGHT_MM} 毫米高的标题栏，${titleStyle}。` +
    `标题用 ${titleFontFamily} 加粗，基准字号 ${titleFontSizePt} pt，字色用 ${textColor}。`
  );
}

function describeSlots(mod: ModuleInstance, project: Project): string {
  let imageIndex = 0;
  let textIndex = 0;

  return mod.slots
    .map((slot) => {
      if (slot.type === 'image') {
        const role = getGenericImageSlotRole(mod, slot, imageIndex++, project);
        const label = mod.showSlotLabels ? '，并留出短标签的位置' : '';
        return `为「${role}」预留${MASK_SHAPE_ZH[slot.maskShape]}图位，${IMAGE_FIT_DESCRIPTION[slot.fit]}${label}。`;
      }

      if (slot.type === 'text') {
        const role = getGenericTextSlotRole(mod, slot, textIndex++, project);
        return `为「${role}」预留${TEXT_ALIGNMENT_DESCRIPTION[slot.align]}的文字区，字号为 ${slot.fontSizePt} pt、字重为 ${slot.fontWeight}、行高为 ${slot.lineHeight}。`;
      }

      const printColor = slot.cmyk ? `，印刷色值为 ${slot.cmyk}` : '';
      const ratio = slot.ratioPct ? `，占比 ${slot.ratioPct}%` : '';
      return `使用 ${slot.hex} 色卡${printColor}${ratio}。`;
    })
    .join('');
}

function describeModule(mod: ModuleInstance, board: Board, project: Project): string {
  const centerX = mod.xMm + mod.widthMm / 2;
  const centerY = mod.yMm + mod.heightMm / 2;
  const horizontal =
    centerX < board.widthMm * 0.36 ? '偏左' : centerX > board.widthMm * 0.64 ? '偏右' : '居中';
  const vertical =
    centerY < board.heightMm * 0.34 ? '上部' : centerY > board.heightMm * 0.66 ? '下部' : '中部';
  const rotation = mod.rotation ? `，旋转 ${roundMm(mod.rotation)}°` : '';
  const { style } = mod;
  const { theme } = project;
  const overrides = [
    style.backgroundColor !== theme.surfaceColor
      ? (style.backgroundColor === 'transparent' ? '卡片底透明' : `卡片底用 ${style.backgroundColor}`)
      : '',
    style.borderColor !== theme.borderColor || style.borderWidthMm !== theme.borderWidthMm
      ? (style.borderWidthMm ? `边框用 ${style.borderColor}，线宽 ${style.borderWidthMm} 毫米` : '采用无边框样式')
      : '',
    style.borderRadiusMm !== theme.borderRadiusMm ? `圆角半径 ${style.borderRadiusMm} 毫米` : '',
  ].filter(Boolean);

  return [
    `将「${getPanelStructuralName(mod, project)}」放在画面${vertical}${horizontal}，距画布左边 ${roundMm(mod.xMm)} 毫米、距顶边 ${roundMm(mod.yMm)} 毫米，宽 ${roundMm(mod.widthMm)} 毫米、高 ${roundMm(mod.heightMm)} 毫米${rotation}。`,
    mod.locked ? '该区块已锁定，请保持位置、尺寸和内部结构。' : '',
    describeModuleHeader(mod),
    `区块内部采用${INTERNAL_LAYOUT_ZH[mod.internalLayout]}，内边距为 ${mod.internalPaddingMm} 毫米，相邻槽位间隔 ${mod.internalGapMm} 毫米。`,
    overrides.length > 0 ? `这一块${overrides.join('，')}。` : '',
    describeSlots(mod, project),
    getModuleDefinition(mod.definitionId)?.promptHint ?? '',
  ].join('');
}

export function buildThemeDesignTokens(project: Project, board: Board) {
  const t = project.theme;
  const tokensObj = {
    specType: 'ip-board-style-tokens-v2',
    boardSpec: {
      preset: board.sizePreset,
      widthMm: board.widthMm,
      heightMm: board.heightMm,
      dpi: board.dpi,
      safeMarginMm: board.safeMarginMm,
      gridSpacingMm: board.gridSpacingMm,
      bleedMm: board.bleedMm,
    },
    colors: {
      canvasBackground: board.backgroundColor,
      moduleSurface: t.surfaceColor,
      moduleBorder: t.borderColor,
      primaryText: t.primaryColor,
      bodyText: t.textColor,
      mutedText: t.mutedTextColor,
      brandAccent: t.accentColor,
    },
    typography: {
      titleFont: t.titleFont,
      bodyFont: t.bodyFont,
      titleStyle: t.titleStyle,
    },
    shapeAndDecoration: {
      borderRadiusMm: t.borderRadiusMm,
      borderWidthMm: t.borderWidthMm,
      decorativeStyle: board.decorativeStyle,
    },
  };

  const cssVars = [
    `:root {`,
    `  --board-bg: ${board.backgroundColor};`,
    `  --module-surface: ${t.surfaceColor};`,
    `  --module-border: ${t.borderColor};`,
    `  --text-primary: ${t.primaryColor};`,
    `  --text-body: ${t.textColor};`,
    `  --text-muted: ${t.mutedTextColor};`,
    `  --brand-accent: ${t.accentColor};`,
    `  --font-title: "${t.titleFont}", sans-serif;`,
    `  --font-body: "${t.bodyFont}", sans-serif;`,
    `  --module-radius: ${t.borderRadiusMm}mm;`,
    `  --module-border-width: ${t.borderWidthMm}mm;`,
    `}`,
  ].join('\n');

  return {
    designTokensJson: JSON.stringify(tokensObj, null, 2),
    designTokensCss: cssVars,
  };
}

export function buildLayoutBlueprint(project: Project, board: Board) {
  const blueprint = {
    format: 'ip-board-layout-v2',
    decoupledSpec: {
      ipCharacter: 'EXTERNAL_REFERENCE_REQUIRED',
      copywriting: 'EXTERNAL_TEXT_REQUIRED',
    },
    board: {
      role: sanitizeLayoutText(board.role, project, '展板排版'),
      sizePreset: board.sizePreset,
      widthMm: board.widthMm,
      heightMm: board.heightMm,
      dpi: board.dpi,
      safeMarginMm: board.safeMarginMm,
      gridSpacingMm: board.gridSpacingMm,
      bleedMm: board.bleedMm,
      showBoardHeader: board.showBoardHeader,
      decorativeStyle: board.decorativeStyle,
      backgroundColor: board.backgroundColor,
    },
    modules: [...board.modules]
      .filter((m) => m.visible)
      .sort((a, b) => a.zIndex - b.zIndex)
      .map((m) => {
        let imageIdx = 0;
        let textIdx = 0;
        let swatchIdx = 0;
        return {
          definitionId: m.definitionId,
          role: getPanelStructuralName(m, project),
          importance: m.importance,
          locked: m.locked,
          internalLayout: m.internalLayout,
          arrangementRule: INTERNAL_LAYOUT_ZH[m.internalLayout] ?? m.internalLayout,
          geometryMm: {
            x: roundMm(m.xMm, 1),
            y: roundMm(m.yMm, 1),
            width: roundMm(m.widthMm, 1),
            height: roundMm(m.heightMm, 1),
            rotation: roundMm(m.rotation, 1),
          },
          relativePct: {
            x: Number(((m.xMm / board.widthMm) * 100).toFixed(1)),
            y: Number(((m.yMm / board.heightMm) * 100).toFixed(1)),
            width: Number(((m.widthMm / board.widthMm) * 100).toFixed(1)),
            height: Number(((m.heightMm / board.heightMm) * 100).toFixed(1)),
          },
          slotsSummary: m.slots.map((s) => {
            if (s.type === 'image') {
              const role = getGenericImageSlotRole(m, s, imageIdx++, project);
              return { type: s.type, role, fit: s.fit, maskShape: s.maskShape };
            }
            if (s.type === 'text') {
              const role = getGenericTextSlotRole(m, s, textIdx++, project);
              return { type: s.type, role, align: s.align, fontSizePt: s.fontSizePt };
            }
            swatchIdx++;
            return { type: s.type, role: `色卡槽 ${swatchIdx}`, hex: s.hex, ratioPct: s.ratioPct };
          }),
        };
      }),
  };

  return JSON.stringify(blueprint, null, 2);
}

export function buildBoardPrompt(project: Project, board: Board): CompiledBoardPrompt {
  const modules = board.modules
    .filter((mod) => mod.visible)
    .sort((a, b) => a.yMm - b.yMm || a.xMm - b.xMm || a.zIndex - b.zIndex);
  const focalModule =
    modules.find((mod) => mod.importance === 'hero' || mod.definitionId === 'char_hero') ??
    modules.reduce<ModuleInstance | undefined>((largest, mod) => {
      return !largest || mod.widthMm * mod.heightMm > largest.widthMm * largest.heightMm
        ? mod
        : largest;
    }, undefined);

  const { theme } = project;
  const width = roundMm(board.widthMm);
  const height = roundMm(board.heightMm);
  const orientation =
    board.widthMm === board.heightMm ? '方形' : board.widthMm > board.heightMm ? '横版' : '竖版';
  const role = sanitizeLayoutText(board.role, project, '角色展示');
  const bleed = board.bleedMm > 0 ? `印刷时每边另留 ${board.bleedMm} 毫米出血。` : '';
  const frame = theme.borderWidthMm > 0
    ? `卡片边框用 ${theme.borderColor}，线宽 ${theme.borderWidthMm} 毫米。`
    : '卡片采用无边框样式。';

  const paragraphs = [
    `请制作一张 IP 设计展板，按「${role}」这一页的结构组织画面。采用${orientation}画幅，成品尺寸为 ${width} × ${height} 毫米，目标精度为 ${board.dpi} DPI，四周留出 ${board.safeMarginMm} 毫米的安全边距。${bleed}`,
    `画布底色用 ${board.backgroundColor}，卡片底色用 ${theme.surfaceColor}，强调色用 ${theme.accentColor}，主要文字用 ${theme.primaryColor}。${frame}卡片圆角为 ${theme.borderRadiusMm} 毫米。正文用 ${theme.bodyFont}。${DECORATION_DESCRIPTION[board.decorativeStyle]}`,
    board.showBoardHeader
      ? `在画面顶部预留主副标题位，主标题用 ${theme.titleFont} 加粗放大，副标题用较小字号排在下方。`
      : '从画面顶部直接开始安排内容区块。',
    '角色以随附的角色参考图为依据，保持头身比例、五官、服饰和用色一致。标题、档案与说明文案留待填入。尚未提供素材的位置保留干净的图文留白。',
    focalModule
      ? `以「${getPanelStructuralName(focalModule, project)}」作为视觉焦点，按以下位置安排各区块。`
      : '在画面中保留完整的留白，方便后续加入图文区块。',
    ...modules.map((mod) => describeModule(mod, board, project)),
    '请保持区块彼此分开、边界清楚，图像清晰并留在版面安全区内。角色关键部位应完整可见，画面避免出现乱码、水印和无关装饰。',
  ];

  const { designTokensJson, designTokensCss } = buildThemeDesignTokens(project, board);
  return {
    fullPrompt: paragraphs.join('\n\n'),
    designTokensJson,
    designTokensCss,
    layoutBlueprintJson: buildLayoutBlueprint(project, board),
  };
}
