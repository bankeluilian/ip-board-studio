import { getModuleDefinition } from '@/modules';
import type { Board } from '@/schemas/board';
import type {
  InternalLayoutMode,
  MaskShape,
  ModuleInstance,
  ModuleSlot,
} from '@/schemas/module';
import type { Asset, Project } from '@/schemas/project';
import { roundMm } from '@/utils/units';

export interface ModulePromptItem {
  moduleId: string;
  moduleName: string;
  category: string;
  positionSummary: string;
  sizeSummary: string;
  prompt: string;
}

export interface CompiledBoardPrompt {
  boardId: string;
  boardTitle: string;
  fullPrompt: string;
  midjourneyPrompt: string;
  fluxPrompt: string;
  structuredJsonPrompt: string;
  modulePrompts: ModulePromptItem[];
  negativePrompt: string;
  designTokensJson: string;
  designTokensCss: string;
  layoutBlueprintJson: string;
  generatedAt: string;
}

const INTERNAL_LAYOUT_ZH: Record<InternalLayoutMode, string> = {
  single: '单格满铺（居中主展示区）',
  stack: '垂直顺序堆叠（自上而下依次排列）',
  'row-2': '横向双栏均分并排（左 / 右 2 列）',
  'row-3': '横向三栏均分并排（左 / 中 / 右 3 列）',
  'row-5': '横向五格均分一字排开（5 列）',
  'grid-2x2': '四宫格矩阵（2 列 × 2 行）',
  'grid-3x2': '六宫格矩阵（3 列 × 2 行）',
  'grid-4x2': '八宫格矩阵（4 列 × 2 行）',
  'hero-strip': '大图主景 + 缩略图条组合（1 主图区 + 3 格缩略图条）',
  'split-left-image': '左图右文双栏排布（左侧视觉区 + 右侧文案区）',
  'split-top-image': '上图下文双段排布（上方视觉区 + 下方文案区）',
  'profile-list': '纵向档案条目列表（逐行有序排布）',
  'swatch-row': '横向色卡色块阵列 + 底部比例条与色值标注',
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

function describeRegion(mod: ModuleInstance, board: Board): string {
  const cx = mod.xMm + mod.widthMm / 2;
  const cy = mod.yMm + mod.heightMm / 2;
  const hZone =
    cx < board.widthMm * 0.36 ? '左侧' : cx > board.widthMm * 0.64 ? '右侧' : '水平居中';
  const vZone =
    cy < board.heightMm * 0.34 ? '上部' : cy > board.heightMm * 0.66 ? '下部' : '中部';
  return `${vZone}${hZone}`;
}

function describeRegionEn(mod: ModuleInstance, board: Board): string {
  const cx = mod.xMm + mod.widthMm / 2;
  const cy = mod.yMm + mod.heightMm / 2;
  const hZone =
    cx < board.widthMm * 0.36 ? 'left' : cx > board.widthMm * 0.64 ? 'right' : 'center';
  const vZone =
    cy < board.heightMm * 0.34 ? 'top' : cy > board.heightMm * 0.66 ? 'bottom' : 'middle';
  return `${vZone}-${hZone}`;
}

function describeSlotsDecoupled(mod: ModuleInstance, project: Project): string {
  const parts: string[] = [];
  let imageIdx = 0;
  let textIdx = 0;
  let swatchIdx = 0;

  for (const slot of mod.slots) {
    if (slot.type === 'image') {
      const role = getGenericImageSlotRole(mod, slot, imageIdx, project);
      const maskZh = MASK_SHAPE_ZH[slot.maskShape] ?? slot.maskShape;
      const fitZh =
        slot.fit === 'contain'
          ? '完整居中适配(contain)'
          : slot.fit === 'cover'
            ? '铺满裁切适配(cover)'
            : '拉伸填充(fill)';
      parts.push(
        `外接图槽[${role}]（${fitZh}，遮罩:${maskZh}${mod.showSlotLabels ? '，底/侧部带短标签位' : ''}；IP 形象由外部参考图提供）`,
      );
      imageIdx++;
    } else if (slot.type === 'text') {
      const role = getGenericTextSlotRole(mod, slot, textIdx, project);
      parts.push(
        `外接文案槽[${role}]（字号 ${slot.fontSizePt}pt · 字重 ${slot.fontWeight} · ${slot.align}对齐 · 行高 ${slot.lineHeight}；具体文字由外部另行提供）`,
      );
      textIdx++;
    } else if (slot.type === 'swatch') {
      swatchIdx++;
      const ratio = slot.ratioPct ? ` 占比${slot.ratioPct}%` : '';
      const cmyk = slot.cmyk ? ` ${slot.cmyk}` : '';
      parts.push(`色卡槽${swatchIdx}[${slot.hex}${cmyk}${ratio}]`);
    }
  }
  return parts.join('；');
}

function ratioText(w: number, h: number): string {
  const r = w / Math.max(1, h);
  return `${roundMm(w, 1)}×${roundMm(h, 1)}mm (宽高比 ${r.toFixed(2)}:1)`;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function computeAspectTag(wMm: number, hMm: number): string {
  const w = Math.round(wMm);
  const h = Math.round(hMm);
  const g = gcd(w, h);
  const rw = Math.round(w / g);
  const rh = Math.round(h / g);
  if (rw <= 20 && rh <= 20) return `${rw}:${rh}`;
  const ratio = wMm / hMm;
  if (Math.abs(ratio - 297 / 420) < 0.03) return '5:7';
  if (Math.abs(ratio - 420 / 297) < 0.03) return '7:5';
  return `${roundMm(ratio * 10, 0)}:10`;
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

/**
 * Compile live, canvas-faithful, IP-agnostic AI layout prompts across 4 formats,
 * Design Tokens, and lightweight Layout Blueprint JSON.
 *
 * Character appearance and body copywriting are intentionally omitted because
 * users supply their IP character image and copy externally to image models.
 */
export function buildBoardPrompt(
  project: Project,
  board: Board,
  _assets: Asset[] = [],
): CompiledBoardPrompt {
  const sortedModules = [...board.modules]
    .filter((m) => m.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  const heroModule =
    sortedModules.find((m) => m.importance === 'hero' || m.definitionId === 'char_hero') ??
    sortedModules.reduce<ModuleInstance | null>((best, cur) => {
      if (!best) return cur;
      return cur.widthMm * cur.heightMm > best.widthMm * best.heightMm ? cur : best;
    }, null);

  const lockedModules = sortedModules.filter((m) => m.locked);
  const swatches = sortedModules
    .flatMap((m) => m.slots)
    .filter((s) => s.type === 'swatch')
    .map(
      (s) =>
        `${s.hex}${s.cmyk ? ` (${s.cmyk})` : ''}${s.ratioPct ? ` 占比${s.ratioPct}%` : ''}`,
    );

  const totalBoardArea = board.widthMm * board.heightMm;

  const modulePrompts: ModulePromptItem[] = sortedModules.map((mod, idx) => {
    const def = getModuleDefinition(mod.definitionId);
    const panelName = getPanelStructuralName(mod, project);
    const areaPct = ((mod.widthMm * mod.heightMm) / totalBoardArea) * 100;
    const xPct = (mod.xMm / board.widthMm) * 100;
    const yPct = (mod.yMm / board.heightMm) * 100;
    const x2Pct = ((mod.xMm + mod.widthMm) / board.widthMm) * 100;
    const y2Pct = ((mod.yMm + mod.heightMm) / board.heightMm) * 100;
    const wPct = (mod.widthMm / board.widthMm) * 100;
    const hPct = (mod.heightMm / board.heightMm) * 100;
    const region = describeRegion(mod, board);
    const arrangement = INTERNAL_LAYOUT_ZH[mod.internalLayout] ?? mod.internalLayout;

    const positionSummary = `${region} · 起点(${roundMm(mod.xMm)}mm, ${roundMm(mod.yMm)}mm) · X[${xPct.toFixed(0)}%-${x2Pct.toFixed(0)}%] Y[${yPct.toFixed(0)}%-${y2Pct.toFixed(0)}%]`;
    const sizeSummary = `${ratioText(mod.widthMm, mod.heightMm)} · 占画布 ${wPct.toFixed(0)}%×${hPct.toFixed(0)}%（面积 ${areaPct.toFixed(1)}%）`;

    const prompt = [
      `【模块 ${idx + 1}：${panelName}（重要度:${mod.importance}${mod.locked ? ' · 已锁定不可改动' : ''}）】`,
      `- 在哪里：画布${positionSummary}`,
      `- 尺寸比例：${sizeSummary}${mod.rotation !== 0 ? `，旋转 ${roundMm(mod.rotation, 1)}°` : ''}`,
      `- 怎么排（内部排布）：采用「${arrangement}」（${mod.internalLayout}），内边距 ${mod.internalPaddingMm}mm、子槽间距 ${mod.internalGapMm}mm，共 ${mod.slots.length} 个子槽位 -> ${describeSlotsDecoupled(mod, project)}`,
      `- 容器样式：底色 ${mod.style.backgroundColor}，边框 ${mod.style.borderColor} (${mod.style.borderWidthMm}mm)，圆角 ${mod.style.borderRadiusMm}mm`,
      `- 排版与构图规范：${def?.promptHint ?? '保持模块内结构与展板整体视觉网格协调一致。'}`,
    ].join('\n');

    return {
      moduleId: mod.id,
      moduleName: panelName,
      category: mod.category,
      positionSummary,
      sizeSummary,
      prompt,
    };
  });

  const orientationLabel =
    board.widthMm >= board.heightMm ? '横版横向构图' : '竖版纵向构图';
  const boardRoleClean = sanitizeLayoutText(board.role, project, 'IP 设定展板');

  const sections: string[] = [
    `# AI 生图展板排版提示词（纯版式与空间结构 · 不含具体 IP 名称与文案）`,
    `重要说明：本提示词仅用于向生图模型描述【画布需要什么排版、有哪些功能区块、各区块在哪里、内部怎么排】。具体 IP 角色外观与文案内容均由外部另行提供，严禁自行编造角色名、形象或段落文本。`,
    ``,
    `## 1. 我需要什么排版（画布规格与版式体系）`,
    `- 展板定位：${boardRoleClean}`,
    `- 画幅尺寸：${board.sizePreset}（${roundMm(board.widthMm)} × ${roundMm(board.heightMm)} mm），${orientationLabel}，目标精度 ${board.dpi} DPI，安全边距 ${board.safeMarginMm} mm${board.bleedMm > 0 ? `，印刷出血 ${board.bleedMm} mm` : ''}。`,
    `- 版式装饰与标题体系：装饰体系 ${board.decorativeStyle}，模块标题样式 ${project.theme.titleStyle}，容器统一圆角 ${project.theme.borderRadiusMm} mm、边框线宽 ${project.theme.borderWidthMm} mm。`,
    `- 整体质感：专业商业 IP 设定展板排版，严格留白与对齐，各模块卡片边界清晰、互不遮挡重叠。`,
    ``,
    `## 2. 顶部全局横幅区`,
    board.showBoardHeader
      ? `- 顶部预留全局主/副标题横幅区（位于安全边距顶部）：主标题位使用大字号加粗排版，下方配小字号英文/辅助副标题行；具体标题文字由外部提供，勿模型自拟角色名。`
      : `- 不使用全局顶栏横幅，画布顶部由模块区直接组织主标题与主视觉。`,
    ``,
    `## 3. 主视觉锚点位置`,
    heroModule
      ? `- 核心主视觉锚点为「${getPanelStructuralName(heroModule, project)}」，位于画布${describeRegion(heroModule, board)}（起点 ${roundMm(heroModule.xMm)}mm, ${roundMm(heroModule.yMm)}mm，尺寸 ${roundMm(heroModule.widthMm)}×${roundMm(heroModule.heightMm)}mm，占幅面 ${(
          ((heroModule.widthMm * heroModule.heightMm) / totalBoardArea) *
          100
        ).toFixed(1)}%）。`
      : `- 当前画布未设置主视觉锚点模块，请保持均衡对称的模块化栅格布局。`,
    ``,
    `## 4. 画布里具体有什么、在哪里、怎么排（共 ${sortedModules.length} 个区块）`,
    ...(modulePrompts.length > 0
      ? modulePrompts.map((item) => item.prompt)
      : ['- 当前画布为空，请先放置模块。']),
    ``,
    `## 5. 画布配色与色卡规范`,
    `- 画布背景底色：${board.backgroundColor}；模块卡片底色：${project.theme.surfaceColor}；边框线色：${project.theme.borderColor}；视觉强调色：${project.theme.accentColor}；主文字色：${project.theme.primaryColor}。`,
    swatches.length > 0
      ? `- 色卡槽色值与比例：${swatches.join('、')}。`
      : `- 配色保持低饱和中性衬底 + 克制强调色层级。`,
    ``,
    `## 6. 外接文案区排版与字体规范`,
    `- 标题字体规范：${project.theme.titleFont}；正文字体规范：${project.theme.bodyFont}。`,
    `- 仅在分区编号与短标签位置保留极简占位标识或清晰干净的排版留白框，所有标题/档案/说明文字内容均由用户外部另行提供，禁止生图模型生成大段伪中文或乱码文字。`,
    ``,
    `## 7. 外部 IP 形象接驳约束（一致性要求）`,
    `- 所有图像槽位中的角色立绘、三视图、表情矩阵、动作延展及衍生样机，均须严格参照【用户另外提供的 IP 形象参考图】，保持统一的头身比例、五官结构、服饰细节与配色规律；禁止脱离参考图自由捏造其他角色。`,
    `- 三视图区保持平视正交比例与纯净浅底；文创/品牌应用区呈现柔和影棚光影与真实实物材质质感。`,
    ``,
    `## 8. 不可变动的排版红线`,
    lockedModules.length > 0
      ? `- 严格锁定以下区块的位置、尺寸与内部槽位结构不得变动：${lockedModules.map((m) => `「${getPanelStructuralName(m, project)}」(${roundMm(m.xMm)}mm,${roundMm(m.yMm)}mm)`).join('、')}。`
      : `- 严禁突破 ${board.safeMarginMm}mm 安全边距，严禁区块互相重叠遮挡或擅自改动设定配色 HEX。`,
  ];

  const negativePrompt = [
    'lowres, blurry, deformed anatomy, inconsistent character proportions, mismatched outfit colors across turnaround views',
    'garbled chinese text, gibberish watermark, random signature, invented character names, messy overlapping collage, cluttered rainbow gradients',
    'cropped head or limbs, distorted perspective in turnaround sheet, harsh neon oversaturation, cropped outside margin',
  ].join(', ');

  const ar = computeAspectTag(board.widthMm, board.heightMm);
  const mjRegions = sortedModules
    .slice(0, 8)
    .map((m) => {
      const role = getPanelStructuralName(m, project);
      const wPct = Math.round((m.widthMm / board.widthMm) * 100);
      const hPct = Math.round((m.heightMm / board.heightMm) * 100);
      return `${role} [${m.internalLayout}, ${m.slots.length} slots] in ${describeRegionEn(m, board)} (${wPct}%x${hPct}%)`;
    })
    .join(', ');

  const midjourneyPrompt = [
    `Professional modular IP character design board LAYOUT TEMPLATE ONLY (no specific IP character appearance or copywriting baked in; external character reference image and text supplied separately),`,
    `clean studio editorial grid on ${board.backgroundColor} background, card surface ${project.theme.surfaceColor}, crisp thin borders ${project.theme.borderColor}, accent ${project.theme.accentColor},`,
    mjRegions ? `spatial zones: ${mjRegions},` : '',
    `flat orthographic turnaround alignment, soft studio lighting, clean blank text placeholder boxes without gibberish text,`,
    `[Provide external IP reference via --cref / omni-reference and add copywriting separately]`,
    `--ar ${ar} --style raw --v 6.1 --no blurry, messy, distorted anatomy, gibberish text, random characters`,
  ]
    .filter(Boolean)
    .join(' ');

  const fluxZones = sortedModules
    .map((m, i) => {
      const x1 = ((m.xMm / board.widthMm) * 100).toFixed(0);
      const y1 = ((m.yMm / board.heightMm) * 100).toFixed(0);
      const x2 = (((m.xMm + m.widthMm) / board.widthMm) * 100).toFixed(0);
      const y2 = (((m.yMm + m.heightMm) / board.heightMm) * 100).toFixed(0);
      const def = getModuleDefinition(m.definitionId);
      const panelName = getPanelStructuralName(m, project);
      const imgCount = m.slots.filter((s) => s.type === 'image').length;
      const txtCount = m.slots.filter((s) => s.type === 'text').length;
      const swCount = m.slots.filter((s) => s.type === 'swatch').length;
      const slotMix = [
        imgCount > 0 ? `${imgCount} image slot(s) from external IP ref` : '',
        txtCount > 0 ? `${txtCount} external text placeholder(s)` : '',
        swCount > 0 ? `${swCount} swatch(es)` : '',
      ]
        .filter(Boolean)
        .join(', ');
      return `Zone ${i + 1} [${x1}%-${x2}% X, ${y1}%-${y2}% Y] (${roundMm(m.widthMm)}x${roundMm(m.heightMm)}mm): "${panelName}" | Layout: ${m.internalLayout} (${slotMix}) | ${def?.promptHint ?? 'Keep grid order consistent.'}`;
    })
    .join('\n');

  const fluxPrompt = [
    `[Layout Specification Only] Decoupled IP design board structure — external IP character image and external copywriting will be provided separately; do not invent character names or long text.`,
    `[Canvas] ${roundMm(board.widthMm)}x${roundMm(board.heightMm)}mm (${orientationLabel}, AR ${ar}), background ${board.backgroundColor}, surface ${project.theme.surfaceColor}, border ${project.theme.borderColor}, accent ${project.theme.accentColor}, safe margin ${board.safeMarginMm}mm, decoration ${board.decorativeStyle}.`,
    `[Regional Composition — What, Where, How Arranged]`,
    fluxZones || 'Empty canvas.',
    `[Global Constraints] Follow exact zone coordinates and slot grid counts, keep text boxes clean for external copywriting, keep character consistent with external reference image, zero overlapping panels.`,
  ].join('\n');

  const structuredJsonPrompt = JSON.stringify(
    {
      specType: 'ip-board-layout-prompt-v2',
      decoupledInputs: {
        ipCharacterReference: 'EXTERNAL_IMAGE_REQUIRED',
        copywritingContent: 'EXTERNAL_TEXT_REQUIRED',
        instruction:
          'Generate board strictly following spatial layout, zone dimensions, and internal grid rules; apply external IP character appearance and external text separately.',
      },
      canvas: {
        preset: board.sizePreset,
        widthMm: board.widthMm,
        heightMm: board.heightMm,
        aspectRatio: ar,
        orientation: board.widthMm >= board.heightMm ? 'landscape' : 'portrait',
        dpi: board.dpi,
        safeMarginMm: board.safeMarginMm,
        backgroundColor: board.backgroundColor,
        decorativeStyle: board.decorativeStyle,
      },
      headerZone: {
        enabled: board.showBoardHeader,
        layout: board.showBoardHeader ? 'top-banner-title-subtitle-placeholder' : 'none',
      },
      palette: {
        accent: project.theme.accentColor,
        primary: project.theme.primaryColor,
        surface: project.theme.surfaceColor,
        border: project.theme.borderColor,
        swatches: sortedModules
          .flatMap((m) => m.slots)
          .filter((s) => s.type === 'swatch')
          .map((s) => ({ hex: s.hex, cmyk: s.cmyk, ratioPct: s.ratioPct })),
      },
      panels: sortedModules.map((m, i) => {
        let imageIdx = 0;
        let textIdx = 0;
        let swatchIdx = 0;
        return {
          order: i + 1,
          role: getPanelStructuralName(m, project),
          definitionId: m.definitionId,
          importance: m.importance,
          locked: m.locked,
          where: {
            region: describeRegion(m, board),
            regionEn: describeRegionEn(m, board),
            boundsMm: {
              x: roundMm(m.xMm, 1),
              y: roundMm(m.yMm, 1),
              w: roundMm(m.widthMm, 1),
              h: roundMm(m.heightMm, 1),
            },
            boundsPct: {
              x1: Number(((m.xMm / board.widthMm) * 100).toFixed(1)),
              y1: Number(((m.yMm / board.heightMm) * 100).toFixed(1)),
              x2: Number((((m.xMm + m.widthMm) / board.widthMm) * 100).toFixed(1)),
              y2: Number((((m.yMm + m.heightMm) / board.heightMm) * 100).toFixed(1)),
            },
            areaPct: Number((((m.widthMm * m.heightMm) / totalBoardArea) * 100).toFixed(1)),
            rotationDeg: roundMm(m.rotation, 1),
          },
          howToArrange: {
            internalLayout: m.internalLayout,
            arrangementRule: INTERNAL_LAYOUT_ZH[m.internalLayout] ?? m.internalLayout,
            paddingMm: m.internalPaddingMm,
            gapMm: m.internalGapMm,
            slots: m.slots.map((s) => {
              if (s.type === 'image') {
                return {
                  type: s.type,
                  role: getGenericImageSlotRole(m, s, imageIdx++, project),
                  fit: s.fit,
                  maskShape: s.maskShape,
                  hasLabelSlot: m.showSlotLabels,
                  source: 'external-ip-reference',
                };
              }
              if (s.type === 'text') {
                return {
                  type: s.type,
                  role: getGenericTextSlotRole(m, s, textIdx++, project),
                  fontSizePt: s.fontSizePt,
                  fontWeight: s.fontWeight,
                  align: s.align,
                  lineHeight: s.lineHeight,
                  source: 'external-copywriting',
                };
              }
              swatchIdx++;
              return {
                type: s.type,
                role: `色卡槽 ${swatchIdx}`,
                hex: s.hex,
                cmyk: s.cmyk,
                ratioPct: s.ratioPct,
              };
            }),
          },
        };
      }),
      negativePrompt,
    },
    null,
    2,
  );

  const { designTokensJson, designTokensCss } = buildThemeDesignTokens(project, board);
  const layoutBlueprintJson = buildLayoutBlueprint(project, board);

  return {
    boardId: board.id,
    boardTitle: board.title,
    fullPrompt: sections.join('\n'),
    midjourneyPrompt,
    fluxPrompt,
    structuredJsonPrompt,
    modulePrompts,
    negativePrompt,
    designTokensJson,
    designTokensCss,
    layoutBlueprintJson,
    generatedAt: new Date().toISOString(),
  };
}
