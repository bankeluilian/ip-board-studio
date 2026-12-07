import { getModuleDefinition } from '@/modules';
import type { Board } from '@/schemas/board';
import type { ModuleInstance } from '@/schemas/module';
import type { Asset, Project } from '@/schemas/project';
import { getAssetById } from '@/utils/assetResolver';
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

function describeSlots(mod: ModuleInstance, assets?: Asset[]): string {
  const parts: string[] = [];
  for (const slot of mod.slots) {
    if (slot.type === 'image') {
      const asset = getAssetById(slot.assetId, assets);
      const boundLabel = asset
        ? `已绑定素材「${asset.name}」`
        : slot.imageUrl
          ? '已绑定参考图'
          : '待绘制';
      parts.push(`图像槽[${slot.label}]（适配:${slot.fit}，${boundLabel}）`);
    } else if (slot.type === 'text') {
      const compact = slot.text.replace(/\s+/g, ' ').slice(0, 60);
      parts.push(`文本槽[${slot.label}]：“${compact}${slot.text.length > 60 ? '...' : ''}”`);
    } else if (slot.type === 'swatch') {
      const ratio = slot.ratioPct ? ` 占比${slot.ratioPct}%` : '';
      const cmyk = slot.cmyk ? ` ${slot.cmyk}` : '';
      parts.push(`色卡[${slot.name} ${slot.hex}${cmyk}${ratio}]`);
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
    themeName: t.name,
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
    projectName: project.name,
    themeName: project.theme.name,
    board: {
      title: board.title,
      role: board.role,
      sizePreset: board.sizePreset,
      widthMm: board.widthMm,
      heightMm: board.heightMm,
      dpi: board.dpi,
      safeMarginMm: board.safeMarginMm,
      gridSpacingMm: board.gridSpacingMm,
      bleedMm: board.bleedMm,
      decorativeStyle: board.decorativeStyle,
      backgroundColor: board.backgroundColor,
    },
    modules: [...board.modules]
      .filter((m) => m.visible)
      .sort((a, b) => a.zIndex - b.zIndex)
      .map((m) => ({
        definitionId: m.definitionId,
        name: m.name,
        importance: m.importance,
        locked: m.locked,
        internalLayout: m.internalLayout,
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
        slotsSummary: m.slots.map((s) => ({
          type: s.type,
          label: s.label,
        })),
      })),
  };

  return JSON.stringify(blueprint, null, 2);
}

/**
 * Compile live, canvas-faithful AI image/layout prompts across 4 formats,
 * Design Tokens, and lightweight Layout Blueprint JSON.
 */
export function buildBoardPrompt(
  project: Project,
  board: Board,
  assets: Asset[] = [],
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
  const masterAsset = getAssetById(project.masterAssetId, assets);
  const swatches = sortedModules
    .flatMap((m) => m.slots)
    .filter((s) => s.type === 'swatch')
    .map(
      (s) =>
        `${s.name}(${s.hex}${s.cmyk ? `/${s.cmyk}` : ''}${s.ratioPct ? ` ${s.ratioPct}%` : ''})`,
    );

  const totalBoardArea = board.widthMm * board.heightMm;

  const modulePrompts: ModulePromptItem[] = sortedModules.map((mod, idx) => {
    const def = getModuleDefinition(mod.definitionId);
    const areaPct = ((mod.widthMm * mod.heightMm) / totalBoardArea) * 100;
    const xPct = (mod.xMm / board.widthMm) * 100;
    const yPct = (mod.yMm / board.heightMm) * 100;
    const wPct = (mod.widthMm / board.widthMm) * 100;
    const hPct = (mod.heightMm / board.heightMm) * 100;
    const region = describeRegion(mod, board);

    const positionSummary = `${region} · 坐标(${roundMm(mod.xMm)}mm, ${roundMm(mod.yMm)}mm) · 距左${xPct.toFixed(0)}%/距顶${yPct.toFixed(0)}%`;
    const sizeSummary = `${ratioText(mod.widthMm, mod.heightMm)} · 占画布 ${wPct.toFixed(0)}%×${hPct.toFixed(0)}%（面积 ${areaPct.toFixed(1)}%）`;

    const prompt = [
      `【模块 ${idx + 1}：${mod.name}（重要度:${mod.importance}${mod.locked ? ' · 已锁定不可改动' : ''}）】`,
      `- 位置与区域：位于画布${positionSummary}`,
      `- 尺寸比例：${sizeSummary}${mod.rotation !== 0 ? `，旋转 ${roundMm(mod.rotation, 1)}°` : ''}`,
      `- 内部结构与布局模式：${mod.internalLayout}，含 ${mod.slots.length} 个子区域 -> ${describeSlots(mod, assets)}`,
      `- 视觉样式：容器底色 ${mod.style.backgroundColor}，边框 ${mod.style.borderColor} (${mod.style.borderWidthMm}mm)，圆角 ${mod.style.borderRadiusMm}mm`,
      `- 绘制指令：${def?.promptHint ?? '保持模块内结构与展板整体风格协调一致。'}`,
    ].join('\n');

    return {
      moduleId: mod.id,
      moduleName: mod.name,
      category: mod.category,
      positionSummary,
      sizeSummary,
      prompt,
    };
  });

  const orientationLabel =
    board.widthMm >= board.heightMm ? '横版横向构图' : '竖版纵向构图';

  const sections: string[] = [
    `# IP Board Studio｜AI 展板生成与排版提示词`,
    `项目主题：${project.themePrompt || project.name}`,
    `IP 角色名：${project.ipProfile.characterName} (${project.ipProfile.englishName}) · ${project.ipProfile.identity}`,
    `当前展板：${board.title}（${board.role}）`,
    ``,
    `## 1. 画布规格`,
    `- 画幅尺寸：${board.sizePreset}（${roundMm(board.widthMm)} × ${roundMm(board.heightMm)} mm），${orientationLabel}，目标精度 ${board.dpi} DPI，安全边距 ${board.safeMarginMm} mm${board.bleedMm > 0 ? `，印刷出血 ${board.bleedMm} mm` : ''}。`,
    ``,
    `## 2. 整体设计风格`,
    `- 视觉主题：${project.theme.name}（装饰体系：${board.decorativeStyle}，标题形式：${project.theme.titleStyle}）。`,
    `- 质感要求：专业商业 IP 设定展板，版面克制留白、网格秩序清晰、卡片边框细腻、光影干净统一。`,
    ``,
    `## 3. 主视觉位置`,
    heroModule
      ? `- 核心视觉锚点为「${heroModule.name}」，位于画布${describeRegion(heroModule, board)}（起点 ${roundMm(heroModule.xMm)}mm, ${roundMm(heroModule.yMm)}mm，尺寸 ${roundMm(heroModule.widthMm)}×${roundMm(heroModule.heightMm)}mm，占幅面 ${(
          ((heroModule.widthMm * heroModule.heightMm) / totalBoardArea) *
          100
        ).toFixed(1)}%）。`
      : `- 当前展板尚未放置主视觉模块，请保持均衡展陈构图。`,
    ``,
    `## 4. 模块位置、尺寸比例与内部结构（共 ${sortedModules.length} 个模块）`,
    ...(modulePrompts.length > 0
      ? modulePrompts.map((item) => item.prompt)
      : ['- 当前画布为空，请先放置模块。']),
    ``,
    `## 5. 背景与配色规范`,
    `- 展板背景底色：${board.backgroundColor}；模块卡片底色：${project.theme.surfaceColor}；边框线色：${project.theme.borderColor}；品牌强调色：${project.theme.accentColor}；主文字色：${project.theme.primaryColor}。`,
    swatches.length > 0
      ? `- 画布色卡系统：${swatches.join('、')}。`
      : `- 建议严格延续低饱和主体色与少量高识别强调色。`,
    ``,
    `## 6. 标题与字体规范`,
    board.showBoardHeader
      ? `- 展板顶栏主标题：“${board.headerTitle}”；副标题：“${board.headerSubtitle}”。`
      : `- 不显示全局顶栏，由各模块独立标题组织阅读层级。`,
    `- 标题字体：${project.theme.titleFont}；正文字体：${project.theme.bodyFont}；文字保持锐利对齐。`,
    ``,
    `## 7. 图片素材与渲染要求`,
    `- 角色三视图及基础设定保持平视正交比例、无透视畸变、纯浅底便于抠图或排版。`,
    `- 文创与品牌应用模块呈现真实材质纹理（金属烤漆、哑光 PVC、特种纸张、织物褶皱），影棚柔光摄影质感。`,
    ``,
    `## 8. IP 角色母版一致性强约束`,
    masterAsset
      ? `- 严格锁定 IP 母版参考「${masterAsset.name}」：全展板所有视角与衍生形态必须与母版保持同一头身比、五官轮廓、冠饰/发饰、核心服饰与标志色彩。`
      : `- 全展板内同一 IP 角色（围绕「${project.themePrompt || project.name}」）必须保持严格一致的头身比、五官轮廓、发饰造型、核心服饰结构、标志配色与专属道具细节，禁止跨模块出现画风突变。`,
    ``,
    `## 9. 文字准确性约束`,
    `- 仅在标题与简短角标处保留清晰可读的中英文短词（如 FRONT / SIDE / BACK / 模块名称），禁止 AI 绘图模型直接绘制大段模糊伪中文段落；长段说明文字保留空白文本区后期矢量叠加。`,
    ``,
    `## 10. 禁止修改的设计内容`,
    lockedModules.length > 0
      ? `- 严禁改动或移动以下已锁定模块的位置与内容：${lockedModules.map((m) => `「${m.name}」(${roundMm(m.xMm)}mm,${roundMm(m.yMm)}mm)`).join('、')}。`
      : `- 严禁突破 ${board.safeMarginMm}mm 安全边距，严禁模块互相遮挡或擅自更改既定色板 HEX 值。`,
  ];

  const negativePrompt = [
    'lowres, blurry, deformed anatomy, inconsistent character proportions, mismatched outfit colors across turnaround views',
    'garbled chinese text, gibberish watermark, random signature, messy overlapping collage, cluttered rainbow gradients',
    'cropped head or limbs, distorted perspective in turnaround sheet, harsh neon oversaturation, cropped outside margin',
  ].join(', ');

  const ar = computeAspectTag(board.widthMm, board.heightMm);
  const mjRegions = sortedModules
    .slice(0, 6)
    .map(
      (m) =>
        `${m.subtitle || m.name} in ${describeRegionEn(m, board)} (${Math.round((m.widthMm / board.widthMm) * 100)}%x${Math.round((m.heightMm / board.heightMm) * 100)}%)`,
    )
    .join(', ');

  const midjourneyPrompt = [
    `Professional modular IP character design specification board for "${project.ipProfile.characterName} (${project.ipProfile.englishName})",`,
    `theme: ${project.themePrompt}, clean studio editorial grid layout on ${board.backgroundColor} matte paper background,`,
    `accent color ${project.theme.accentColor}, crisp thin card borders ${project.theme.borderColor},`,
    mjRegions ? `layout panels: ${mjRegions},` : '',
    `flat orthographic turnaround consistency, soft studio lighting, high-craft vinyl & enamel merchandise mockup presentation, no garbled text,`,
    masterAsset ? `[使用 --cref 上传「${masterAsset.name}」保持角色一致性]` : '',
    `--ar ${ar} --style raw --v 6.1 --no blurry, messy, distorted anatomy, gibberish text`,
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
      return `Zone ${i + 1} [${x1}%-${x2}% X, ${y1}%-${y2}% Y]: "${m.name}" (${m.internalLayout}) — ${def?.promptHint ?? m.subtitle ?? ''}`;
    })
    .join('\n');

  const fluxPrompt = [
    `[Canvas] ${roundMm(board.widthMm)}x${roundMm(board.heightMm)}mm (${orientationLabel}), background ${board.backgroundColor}, theme "${project.theme.name}", accent ${project.theme.accentColor}.`,
    `[Character Identity] ${project.ipProfile.characterName} (${project.ipProfile.englishName}) — ${project.themePrompt}.${masterAsset ? ` Reference Master: ${masterAsset.name}.` : ''}`,
    `[Regional Composition]`,
    fluxZones || 'Empty canvas.',
    `[Global Constraints] Crisp typography hierarchy, clean whitespace margins (${board.safeMarginMm}mm), zero overlapping panels, no pseudo-Chinese text.`,
  ].join('\n');

  const structuredJsonPrompt = JSON.stringify(
    {
      ipProfile: project.ipProfile,
      masterAsset: masterAsset ? { id: masterAsset.id, name: masterAsset.name } : null,
      canvas: {
        preset: board.sizePreset,
        widthMm: board.widthMm,
        heightMm: board.heightMm,
        dpi: board.dpi,
        safeMarginMm: board.safeMarginMm,
        backgroundColor: board.backgroundColor,
        decorativeStyle: board.decorativeStyle,
      },
      palette: {
        accent: project.theme.accentColor,
        primary: project.theme.primaryColor,
        surface: project.theme.surfaceColor,
        border: project.theme.borderColor,
        swatches: sortedModules
          .flatMap((m) => m.slots)
          .filter((s) => s.type === 'swatch')
          .map((s) => ({ name: s.name, hex: s.hex, cmyk: s.cmyk, ratioPct: s.ratioPct })),
      },
      panels: sortedModules.map((m) => ({
        name: m.name,
        importance: m.importance,
        locked: m.locked,
        boundsMm: {
          x: roundMm(m.xMm, 1),
          y: roundMm(m.yMm, 1),
          w: roundMm(m.widthMm, 1),
          h: roundMm(m.heightMm, 1),
        },
        layout: m.internalLayout,
        slots: m.slots.map((s) =>
          s.type === 'image'
            ? { type: s.type, label: s.label, asset: getAssetById(s.assetId, assets)?.name ?? 'pending' }
            : s.type === 'text'
              ? { type: s.type, label: s.label, text: s.text }
              : { type: s.type, name: s.name, hex: s.hex, ratioPct: s.ratioPct },
        ),
      })),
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
