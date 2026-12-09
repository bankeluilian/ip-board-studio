import { getModuleDefinition, MODULE_CATALOG } from '@/modules';
import { BUILTIN_TEMPLATES } from '@/modules/presets/templates';
import type { Board } from '@/schemas/board';
import type {
  ImageFit,
  InternalLayoutMode,
  MaskShape,
  ModuleInstance,
  ModuleSlot,
  TextAlign,
} from '@/schemas/module';
import type { Asset, Project } from '@/schemas/project';
import { roundMm } from '@/utils/units';
import { MODULE_HEADER_HEIGHT_MM } from './canvas';
import { getCharacterReference, getLayoutReference } from './generation';

export interface CompiledBoardPrompt {
  fullPrompt: string;
  designTokensJson: string;
  designTokensCss: string;
  layoutBlueprintJson: string;
}

interface BoardPromptOptions {
  assets?: readonly Asset[];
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
    headerTitle: '',
    headerSubtitle: '',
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
              label: role,
              caption: undefined,
            };
          }
          if (slot.type === 'text') {
            const role = getGenericTextSlotRole(mod, slot, textIdx++, project);
            return {
              ...slot,
              label: role,
              text: '',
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

const TEMPLATE_COPY = new Set([
  '01 · IP 基础形象',
  'IP CHARACTER DESIGN BOARD',
  'MODULAR VISUAL SPECIFICATION · 01',
  '示例角色',
  'TEMPLATE IP',
  '未命名角色',
  '原创 IP 角色',
  'ORIGINAL IP',
  'IP CHARACTER',
  'IP 形象设定',
  'IP 形象设定模板',
  '文化创意 / 品牌形象大使',
  'IP 形象展板排版设计',
  '原创 IP 形象设计',
  '未命名模板项目',
  '新 IP 形象展板项目',
  '未命名 IP 展板项目',
  '非遗文化 / 原创潮玩吉祥物设计',
  '以模块化规范系统化呈现 IP 设定与文创应用',
  '模块化 IP 形象展板标准排版示例',
  '角色名称 / CHARACTER NAME',
  '角色定位 / IP 形象设定',
  'EXPRESSIONS & DYNAMIC POSES',
  'CULTURAL MERCHANDISE LINEUP',
  'BRAND & SPATIAL APPLICATIONS',
  'CULTURAL NARRATIVE & PROCESS',
  ...MODULE_CATALOG.flatMap((definition) =>
    definition.slots.flatMap((slot) => slot.type === 'text' ? [slot.text.trim()] : []),
  ),
  ...BUILTIN_TEMPLATES.flatMap((template) => [
    template.description,
    template.headerTitle,
    template.headerSubtitle,
    ...template.modules.flatMap((mod) =>
      mod.slots.flatMap((slot) => slot.type === 'text' ? [slot.text.trim()] : []),
    ),
  ]),
]);

function providedCopy(value: string | undefined): string | undefined {
  const text = value?.trim();
  if (!text || TEMPLATE_COPY.has(text)) return undefined;
  if (/^(?:\[外接|请双击编辑|IP 展板模板系列[:：]|TEMPLATE \d|(?:MODULAR SERIES · )?BOARD 0[1-5] ·|EXTERNAL SUBTITLE PLACEHOLDER)/iu.test(text)) {
    return undefined;
  }
  if (/^(?:待填写|待补充|占位文案|标题占位|预留文案|外接文案\s*[·・：:]\s*(?:主标题|副标题)|SUBTITLE)$/iu.test(text)) {
    return undefined;
  }
  return text;
}

function describeGenerationBrief(project: Project, assets: ReadonlyMap<string, Asset>, hasSuppliedCopy: boolean): string {
  const theme = providedCopy(project.themePrompt);
  const { characterName, englishName, identity, tagline } = project.ipProfile;
  const facts = [
    [theme, '项目主题'],
    [providedCopy(characterName), '角色中文名'],
    [providedCopy(englishName), '角色英文名'],
    [providedCopy(identity), '角色身份'],
    [providedCopy(tagline), '角色标语'],
  ].flatMap(([value, label]) => value ? [`${label}沿用「${value}」。`] : []);

  const characterImages = project.boards.flatMap((board) =>
    board.modules
      .filter((mod) => mod.visible && mod.category === 'character')
      .flatMap((mod) => mod.slots.filter((slot) => slot.type === 'image')),
  );
  const master = getCharacterReference(project, assets);
  const consistent = '主视觉、三视图、表情、动作和文创应用沿用同一个角色，统一体型、服饰、标志道具和主色。';

  if (master) {
    return [...facts, `以随附的「${master.name}」作为整套展板的角色母版，保留该角色的五官、体型、服饰、标志性配件和配色。`, consistent].join('');
  }

  if (characterImages.some((slot) => slot.imageUrl)) {
    return [...facts, '沿用本次提供的角色参考图，保留角色的造型和识别特征。', consistent].join('');
  }

  const hasCopy = project.boards.some((board) =>
    (board.showBoardHeader && Boolean(providedCopy(board.headerTitle) || providedCopy(board.headerSubtitle))) ||
    board.modules.some((mod) => mod.visible && mod.slots.some((slot) =>
      slot.type === 'text' && Boolean(providedCopy(slot.text)),
    )),
  );
  if (facts.length > 0 || hasCopy || hasSuppliedCopy) {
    return [...facts, '缺少角色参考图时，根据已有主题和角色资料设计统一的原创形象，按照已有名称和文案延展。', consistent].join('');
  }

  return `角色图和角色设定都缺失时，自行创作一个原创 IP 角色，确定角色名称、身份、外观和设定故事，再根据角色设定写齐缺少的展板文案。${consistent}`;
}

function describeProvidedModuleContent(
  mod: ModuleInstance,
  project: Project,
  assets: ReadonlyMap<string, Asset>,
): string[] {
  return mod.slots.flatMap((slot) => {
    const section = getPanelStructuralName(mod, project);
    if (slot.type === 'text') {
      const copy = providedCopy(slot.text);
      return copy ? [`在参考图对应的「${section}」区块原样排入「${copy}」。`] : [];
    }
    if (slot.type !== 'image') return [];
    const asset = slot.assetId ? assets.get(slot.assetId) : undefined;
    const caption = providedCopy(slot.caption);
    return [
      ...(asset ? [`在参考图对应的「${section}」区块使用随附图片「${asset.name}」。`] : []),
      ...(caption ? [`在该区块保留图注「${caption}」。`] : []),
    ];
  });
}

function describeModuleHeader(mod: ModuleInstance, name: string): string {
  if (!mod.showHeader) {
    return '省去区块标题栏，内容从顶部内边距处直接排起。';
  }

  return `在区块顶部使用 ${MODULE_HEADER_HEIGHT_MM} 毫米高的标题栏，写入「${name}」。`;
}

function describeSlots(
  mod: ModuleInstance,
  project: Project,
  assets: ReadonlyMap<string, Asset>,
): string {
  let imageIndex = 0;
  let textIndex = 0;
  let swatchIndex = 0;

  return mod.slots
    .map((slot) => {
      if (slot.type === 'image') {
        const role = getGenericImageSlotRole(mod, slot, imageIndex++, project);
        const mask = MASK_SHAPE_ZH[slot.maskShape];
        const fit = IMAGE_FIT_DESCRIPTION[slot.fit];
        const bound = slot.assetId ? assets.get(slot.assetId) : undefined;
        const image = bound
          ? `直接使用随附图片「${bound.name}」，保留原图主体`
          : slot.imageUrl
            ? '沿用本次提供的该图位素材'
            : '按图位用途生成完整图像，涉及角色时沿用本系列角色';
        const caption = providedCopy(slot.caption);
        const label = mod.showSlotLabels
          ? caption ? `，短标签原样写「${caption}」` : '，配上与画面内容一致的短标签'
          : '';
        return `「${role}」使用${mask}图位，${image}，${fit}${label}。`;
      }

      if (slot.type === 'text') {
        const role = getGenericTextSlotRole(mod, slot, textIndex++, project);
        const alignment = TEXT_ALIGNMENT_DESCRIPTION[slot.align];
        const copy = providedCopy(slot.text);
        return copy
          ? `为「${role}」原样排入「${copy}」，${alignment}。`
          : `为「${role}」补写符合主题和角色设定的简短文案，${alignment}。`;
      }

      swatchIndex += 1;
      return `在第 ${swatchIndex} 个色卡位展示本套配色中的对应颜色，标注实际色值和用色比例。`;
    })
    .join('');
}

function describeModule(
  mod: ModuleInstance,
  board: Board,
  project: Project,
  assets: ReadonlyMap<string, Asset>,
): string {
  const centerX = mod.xMm + mod.widthMm / 2;
  const centerY = mod.yMm + mod.heightMm / 2;
  const horizontal =
    centerX < board.widthMm * 0.36 ? '偏左' : centerX > board.widthMm * 0.64 ? '偏右' : '居中';
  const vertical =
    centerY < board.heightMm * 0.34 ? '上部' : centerY > board.heightMm * 0.66 ? '下部' : '中部';
  const rotation = mod.rotation ? `，旋转 ${roundMm(mod.rotation)}°` : '';
  const name = mod.name.trim() || getPanelStructuralName(mod, project);

  return [
    `将「${name}」放在画面${vertical}${horizontal}，距画布左边 ${roundMm(mod.xMm)} 毫米、距顶边 ${roundMm(mod.yMm)} 毫米，宽 ${roundMm(mod.widthMm)} 毫米、高 ${roundMm(mod.heightMm)} 毫米${rotation}。`,
    mod.locked ? '该区块已锁定，请保持位置、尺寸和内部结构。' : '',
    describeModuleHeader(mod, name),
    `区块内部采用${INTERNAL_LAYOUT_ZH[mod.internalLayout]}，内边距为 ${mod.internalPaddingMm} 毫米，相邻槽位间隔 ${mod.internalGapMm} 毫米。`,
    describeSlots(mod, project, assets),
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
      ipCharacter: 'USE_PROVIDED_OR_CREATE',
      copywriting: 'USE_PROVIDED_OR_CREATE',
      visualStyle: 'MODEL_DEFINED',
      layoutSource: board.layoutReferenceAssetId ? 'ATTACHED_LAYOUT_IMAGE_FIRST' : 'EXPORTED_BOARD_LAYOUT',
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
            return { type: s.type, role: `色卡槽 ${swatchIdx}` };
          }),
        };
      }),
  };

  return JSON.stringify(blueprint, null, 2);
}

export function buildBoardPrompt(
  project: Project,
  board: Board,
  options: BoardPromptOptions = {},
): CompiledBoardPrompt {
  const assets = new Map((options.assets ?? [])
    .filter((asset) => asset.projectId === project.id)
    .map((asset) => [asset.id, asset]));
  const layoutReference = getLayoutReference(board, options.assets ?? []);
  const suppliedCopy = board.generationCopy?.trim();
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

  const width = roundMm(board.widthMm);
  const height = roundMm(board.heightMm);
  const orientation =
    board.widthMm === board.heightMm ? '方形' : board.widthMm > board.heightMm ? '横版' : '竖版';
  const bleed = board.bleedMm > 0 ? `印刷时每边另留 ${board.bleedMm} 毫米出血。` : '';
  const outputSize = `采用${orientation}画幅，成品尺寸为 ${width} × ${height} 毫米，目标精度为 ${board.dpi} DPI，四周留出 ${board.safeMarginMm} 毫米的安全边距。${bleed}`;
  const opening = [
    '请生成一张图文齐备、可直接交付的完整 IP 设计展板图片。',
    '严格按随本提示词上传的展板模板图排版，保持模板的标题区、分区数量和顺序、图文槽位、相对位置、大小比例、对齐和留白。',
    layoutReference
      ? `以随附的「${layoutReference.name}」作为版式依据。参考图中的角色、文案和色彩仅用于识别对应的分区与槽位。按图上的实际区块逐一完成。`
      : '下文的坐标与槽位说明用于补充参考，版式有出入时以模板图为准。只提供文字提示时，严格按下文的坐标、网格和槽位排版。',
    outputSize,
  ].join('');
  const title = providedCopy(board.headerTitle);
  const subtitle = providedCopy(board.headerSubtitle);
  const boardHeading = [
    title ? `主标题原样写「${title}」。` : '用角色名称和本页用途拟写主标题。',
    subtitle ? `副标题原样写「${subtitle}」。` : '补写一行说明本页用途的简短副标题。',
  ].join('');

  const paragraphs = [
    opening,
    '如有角色参考，角色外观以随附的角色参考图为准。按用户给出的主题、角色要求和图文素材制作，已有文案原样排入。补齐缺失的图像和文案，为每个缺字位置创作可直接上板的简体中文文案。标题区填写实际主副标题，缺少标题时根据角色名与本页用途拟写。模板中的示例图文和占位标记仅用于定位。',
    describeGenerationBrief(project, assets, Boolean(suppliedCopy)),
    ...(suppliedCopy ? [`请把下列正式文案逐字排进参考图对应的区块，保留原文措辞和顺序。\n${suppliedCopy}`] : []),
    '根据主题和已有角色素材自行设计配色、字体、插画风格和装饰，让整套展板的视觉语言统一。',
    ...(layoutReference
      ? [
        ...(board.showBoardHeader && title ? [`在参考图的主标题区原样排入「${title}」。`] : []),
        ...(board.showBoardHeader && subtitle ? [`在参考图的副标题区原样排入「${subtitle}」。`] : []),
        ...modules.flatMap((mod) => describeProvidedModuleContent(mod, project, assets)),
      ]
      : [
        board.showBoardHeader
          ? `在画面顶部安排主副标题，突出主标题，副标题排在下方。${boardHeading}`
          : '从画面顶部直接开始安排内容区块。',
        focalModule
          ? `以「${getPanelStructuralName(focalModule, project)}」作为视觉焦点，按以下位置安排各区块。`
          : '以角色主视觉为核心安排清晰的标题、角色档案和色卡。',
        ...modules.map((mod) => describeModule(mod, board, project, assets)),
      ]),
    '逐区完成规定的图文内容，保持分区对齐和边界清楚。图中的动作、表情、视角和相应短标签一致，角色关键部位完整可见。成品文字清晰易读，坐标、占位词和说明指令留在稿外。',
  ];

  const { designTokensJson, designTokensCss } = buildThemeDesignTokens(project, board);
  return {
    fullPrompt: paragraphs.join('\n\n'),
    designTokensJson,
    designTokensCss,
    layoutBlueprintJson: buildLayoutBlueprint(project, board),
  };
}
