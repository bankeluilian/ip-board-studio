import { getModuleDefinition } from '@/modules';
import type { ModuleInstance } from '@/schemas/module';
import { callRemoteJsonPrompt, isRemoteAIActive } from './aiConfig';
import type {
  ContentPlanResult,
  IAIPlannerService,
  PlannedPaletteItem,
  RecommendedModulePlan,
} from './aiInterfaces';

interface DomainRule {
  keywords: string[];
  defaultName: string;
  englishName: string;
  identity: string;
  summary: string;
  story: string;
  designNote: string;
  concept: string;
  palette: PlannedPaletteItem[];
  extraIds: Array<{ id: string; reason: string }>;
}

const DOMAIN_RULES: DomainRule[] = [
  {
    keywords: ['文化', '非遗', '朱子', '国潮', '历史', '书院', '古风', '民俗', '博物馆'],
    defaultName: '文脉小使者',
    englishName: 'HERITAGE SPIRIT',
    identity: '传统文化当代转译大使 / 非遗守护 IP',
    summary: '文化叙事型 IP：强调传统符号转译与当代亲和造型，需重点展现文化元素提取路径与文创产品落地。',
    story: '诞生于东方传统建筑与典籍纹脉之中，融合现代潮玩体块语言，将千年文韵转化为可触可感的日常陪伴。',
    designNote: '提取传统器物与建筑飞檐轮廓，转化为简洁几何造型；色彩克制典雅，兼具平面印刷与实体文创开模可行性。',
    concept: '「守正出新 · 器以载道」—— 让传统精神走进当代青年日常。',
    palette: [
      { hex: '#D46B2C', name: '赤陶橙', cmyk: 'C12 M68 Y88 K0', usage: '主视觉强调', ratioPct: 45 },
      { hex: '#263440', name: '松烟黛', cmyk: 'C82 M64 Y46 K45', usage: '轮廓与主服饰', ratioPct: 35 },
      { hex: '#F3EDE2', name: '宣纸米', cmyk: 'C4 M5 Y11 K0', usage: '基底留白', ratioPct: 20 },
    ],
    extraIds: [
      { id: 'narr_culture_bg', reason: '梳理历史渊源与地域文脉支撑' },
      { id: 'narr_elements', reason: '直观展示“文化原型 -> 视觉转译 -> IP应用”推导过程' },
      { id: 'visual_patterns', reason: '沉淀可用于包装与服饰的连续纹样' },
    ],
  },
  {
    keywords: ['科技', '机甲', 'AI', '数字', '虚拟', '未来', '硬件', '潮玩', '盲盒', '赛博', '机械'],
    defaultName: 'NEO-01 机甲伙伴',
    englishName: 'CYBER UNIT-01',
    identity: '未来智能体 / 模块化潮流手办原型',
    summary: '潮玩/科技设定型 IP：重视正交结构比例、材质细节特写与多形态衍生盲盒体系。',
    story: '源自近未来实验室的轻量级情感交互核心，外覆磨砂复合装甲与高对比能量灯带，兼具极客感与亲和力。',
    designNote: '采用 2.5 头身潮玩比例与模块化可拆件设计，突出哑光 ABS 与金属质感对比，适配盲盒量产与数字皮肤延展。',
    concept: '「秩序与温度并存」—— 让冷硬科技轮廓拥有温暖的情感接口。',
    palette: [
      { hex: '#356D9E', name: '电镀钴蓝', cmyk: 'C78 M45 Y15 K5', usage: '能源灯带/核心视觉', ratioPct: 40 },
      { hex: '#1C242E', name: '深钛碳灰', cmyk: 'C80 M68 Y55 K60', usage: '机甲结构/轮廓', ratioPct: 35 },
      { hex: '#EEF2F6', name: '微光银白', cmyk: 'C6 M3 Y2 K0', usage: '主壳体留白', ratioPct: 25 },
    ],
    extraIds: [
      { id: 'char_proportion', reason: '明确潮玩/手办量产所需的精确头身比例尺' },
      { id: 'char_details', reason: '拆解核心装备、涂装材质与结构分件细节' },
      { id: 'merch_blindbox', reason: '规划盲盒常规款与隐藏款衍生矩阵' },
    ],
  },
  {
    keywords: ['城市', '文旅', '景区', '乡村', '茶饮', '品牌', '商业', '吉祥物', '咖啡'],
    defaultName: '漫游小茶灵',
    englishName: 'CITY MASCOT',
    identity: '城市生活代言人 / 品牌联名吉祥物',
    summary: '商业文旅品牌型 IP：突出高辨识度主视觉、社交传播表情包与快闪空间/包装应用。',
    story: '穿梭于城市街巷与市井烟火之间，手举标志饮品杯与旅行铭牌，成为连接线下快闪空间与社交传播的桥梁。',
    designNote: '圆润饱满的轮廓与大面积品牌记忆色块，确保在小型杯套贴纸、表情包及 3 米美陈雕塑上均有高清晰识别度。',
    concept: '「城市日常里的治愈微光」—— 强化场景传播力与联名延展度。',
    palette: [
      { hex: '#D46B2C', name: '暖阳陶橙', cmyk: 'C12 M68 Y88 K0', usage: '品牌记忆主色', ratioPct: 45 },
      { hex: '#5D8A78', name: '青岚绿', cmyk: 'C65 M25 Y52 K8', usage: '自然与辅助延展', ratioPct: 30 },
      { hex: '#FAF8F4', name: '燕麦奶白', cmyk: 'C2 M3 Y6 K0', usage: '画布基底', ratioPct: 25 },
    ],
    extraIds: [
      { id: 'brand_poster', reason: '检验 IP 在线下海报与主KV传播场景中的表现力' },
      { id: 'brand_space', reason: '展示文旅美陈打卡装置与快闪空间导视落地' },
      { id: 'merch_packaging', reason: '呈现景区伴手礼与茶饮联名外包装视觉' },
    ],
  },
];

const CORE_PLAN_IDS: Array<{ id: string; reason: string; role: string }> = [
  { id: 'char_hero', reason: '确立展板核心视觉焦点与角色完整神态', role: 'IP 基础形象' },
  { id: 'char_turnaround', reason: '提供正面/侧面/背面标准正交结构参考', role: 'IP 基础形象' },
  { id: 'profile_card', reason: '交代角色姓名、性格、身份与基础设定档案', role: 'IP 基础形象' },
  { id: 'narr_design_note', reason: '说明造型思路、灵感来源与核心设计原则', role: '文化背景与设计理念' },
  { id: 'visual_primary_colors', reason: '固化主色与辅助色规范，保证系列展板色彩一致', role: 'IP 基础形象' },
  { id: 'expr_stickers', reason: '增强角色人格化表达与社交媒体传播亲和力', role: '角色表情与动作' },
  { id: 'merch_products', reason: '验证 IP 商业化延展与文创实体落地可行性', role: '文创产品' },
  { id: 'brand_identity', reason: '完善品牌 VI 联名锁定与实际应用场景', role: '品牌应用' },
];

function extractQuotedOrTopicName(topic: string, fallback: string): string {
  const quoted = topic.match(/[「“"']([^」”"']{1,16})[」”"']/);
  if (quoted?.[1]) return quoted[1];
  const cleaned = topic
    .replace(/IP|ip|设计|形象|展板|系列|策划|主题/g, '')
    .trim();
  if (cleaned.length >= 2 && cleaned.length <= 12) return cleaned;
  return fallback;
}

export class LocalAIPlannerService implements IAIPlannerService {
  get mode() {
    return isRemoteAIActive() ? ('remote-api' as const) : ('local-simulation' as const);
  }

  get providerLabel() {
    return isRemoteAIActive()
      ? '已配置远程大模型 API（异常时自动回退本地规则）'
      : '本地策划规则引擎（模拟模式 · 可在模型设置中接入 API）';
  }

  async planFromTopic(topic: string): Promise<ContentPlanResult> {
    const cleanTopic = topic.trim() || '原创 IP 形象设计';
    const matched = DOMAIN_RULES.find((rule) =>
      rule.keywords.some((kw) => cleanTopic.toLowerCase().includes(kw.toLowerCase())),
    );

    const charName = extractQuotedOrTopicName(
      cleanTopic,
      matched?.defaultName ?? `${cleanTopic.slice(0, 6)}少年`,
    );
    const englishName = matched?.englishName ?? 'ORIGINAL IP CHARACTER';
    const identity = matched?.identity ?? `围绕「${cleanTopic}」打造的原创 IP 形象`;
    const storyText =
      matched?.story ??
      `围绕「${cleanTopic}」主题诞生的核心角色「${charName}」，以鲜明的视觉辨识度与性格反差连接线上内容与线下文创体验。`;
    const designNoteText =
      matched?.designNote ??
      `围绕「${cleanTopic}」进行符号提炼与造型简化，确保正面/侧面/背面三视图结构统一，适配表情包与周边开发。`;
    const conceptText =
      matched?.concept ?? `「${charName}」—— 围绕 ${cleanTopic} 的符号美学与陪伴表达。`;

    const palette: PlannedPaletteItem[] = matched?.palette ?? [
      { hex: '#D46B2C', name: '活力主橙', cmyk: 'C12 M68 Y88 K0', usage: '主视觉强调', ratioPct: 45 },
      { hex: '#263440', name: '结构墨青', cmyk: 'C82 M64 Y46 K45', usage: '轮廓与辅助色', ratioPct: 35 },
      { hex: '#FAF8F4', name: '宣纸米白', cmyk: 'C2 M3 Y6 K0', usage: '画布留白', ratioPct: 20 },
    ];

    // Attempt optional BYOK Remote API enrichment
    if (isRemoteAIActive()) {
      const remote = await callRemoteJsonPrompt<{
        characterName?: string;
        englishName?: string;
        identity?: string;
        positioningSummary?: string;
        storyText?: string;
        designNoteText?: string;
        conceptText?: string;
      }>(
        '你是资深 IP 形象设计策划总监。根据用户输入主题返回严格 JSON：{characterName, englishName, identity, positioningSummary, storyText, designNoteText, conceptText}，中文简练专业。',
        `IP主题：${cleanTopic}`,
      );
      if (remote?.characterName) {
        return this.assembleResult({
          mode: 'remote-api',
          providerLabel: '远程大模型 API 策划输出',
          topic: cleanTopic,
          characterName: remote.characterName,
          englishName: remote.englishName || englishName,
          identity: remote.identity || identity,
          storyText: remote.storyText || storyText,
          designNoteText: remote.designNoteText || designNoteText,
          conceptText: remote.conceptText || conceptText,
          positioningSummary:
            remote.positioningSummary ||
            matched?.summary ||
            `围绕「${cleanTopic}」定制的 IP 模块化展板策划方案。`,
          palette,
          matched,
        });
      }
    }

    return this.assembleResult({
      mode: 'local-simulation',
      providerLabel: '本地策划规则引擎（模拟模式 · 可配置远程 API）',
      topic: cleanTopic,
      characterName: charName,
      englishName,
      identity,
      storyText,
      designNoteText,
      conceptText,
      positioningSummary:
        matched?.summary ??
        `围绕「${cleanTopic}」构建从角色核心造型、设定规范到表情包、文创与品牌落地的完整模块化展板结构。`,
      palette,
      matched,
    });
  }

  private assembleResult(params: {
    mode: 'local-simulation' | 'remote-api';
    providerLabel: string;
    topic: string;
    characterName: string;
    englishName: string;
    identity: string;
    storyText: string;
    designNoteText: string;
    conceptText: string;
    positioningSummary: string;
    palette: PlannedPaletteItem[];
    matched?: DomainRule;
  }): ContentPlanResult {
    const seen = new Set<string>();
    const recommendedModules: RecommendedModulePlan[] = [];

    for (const item of CORE_PLAN_IDS) {
      const def = getModuleDefinition(item.id);
      if (!def || seen.has(def.id)) continue;
      seen.add(def.id);
      recommendedModules.push({
        definitionId: def.id,
        name: def.name,
        category: def.category,
        reason: item.reason,
        recommended: true,
        boardRole: item.role,
      });
    }

    const extraList = params.matched?.extraIds ?? [
      { id: 'char_dynamic', reason: '丰富角色标志性动态张力姿态' },
      { id: 'narr_elements', reason: '呈现灵感符号提炼到角色应用的转译链路' },
      { id: 'merch_badge', reason: '拓展轻量高频徽章衍生单品' },
    ];

    for (const extra of extraList) {
      const def = getModuleDefinition(extra.id);
      if (!def || seen.has(def.id)) continue;
      seen.add(def.id);
      recommendedModules.push({
        definitionId: def.id,
        name: def.name,
        category: def.category,
        reason: extra.reason,
        recommended: true,
      });
    }

    const seriesPlan = [
      {
        title: `01 · ${params.characterName} 基础形象`,
        role: 'IP 基础形象',
        scheme: 'editorial-magazine' as const,
        moduleIds: [
          'char_hero',
          'profile_card',
          'visual_primary_colors',
          'narr_design_note',
          'char_turnaround',
          'char_proportion',
        ],
      },
      {
        title: `02 · 表情与动态姿态`,
        role: '角色表情与动作',
        scheme: 'modular-grid' as const,
        moduleIds: ['expr_stickers', 'char_dynamic', 'expr_poses', 'expr_actions'],
      },
      {
        title: `03 · 文创衍生开发`,
        role: '文创产品',
        scheme: 'hero-center' as const,
        moduleIds: [
          'merch_products',
          'merch_packaging',
          'merch_badge',
          'merch_keychain',
          params.matched?.extraIds.some((e) => e.id === 'merch_blindbox')
            ? 'merch_blindbox'
            : 'merch_plush',
        ],
      },
      {
        title: `04 · 品牌与叙事应用`,
        role: '品牌应用',
        scheme: 'turnaround-matrix' as const,
        moduleIds: [
          'narr_elements',
          'brand_poster',
          'brand_identity',
          'brand_space',
          'narr_concept',
        ],
      },
    ];

    return {
      mode: params.mode,
      providerLabel: params.providerLabel,
      topic: params.topic,
      characterName: params.characterName,
      englishName: params.englishName,
      identity: params.identity,
      storyText: params.storyText,
      designNoteText: params.designNoteText,
      conceptText: params.conceptText,
      positioningSummary: params.positioningSummary,
      suggestedPalette: params.palette,
      recommendedModules,
      seriesPlan,
    };
  }
}

/**
 * Rewrite newly created module text & color slots dynamically to match
 * the user's planned IP topic — eliminating stale sample placeholder names.
 */
export function applyTopicRewriteToModule(
  mod: ModuleInstance,
  plan: ContentPlanResult,
): ModuleInstance {
  const accent = plan.suggestedPalette[0]?.hex ?? mod.style.accentColor;

  if (mod.definitionId === 'visual_primary_colors') {
    let idx = 0;
    return {
      ...mod,
      style: { ...mod.style, accentColor: accent },
      slots: mod.slots.map((s) => {
        if (s.type !== 'swatch') return s;
        const p = plan.suggestedPalette[idx++];
        return p
          ? {
              ...s,
              hex: p.hex,
              name: p.name,
              cmyk: p.cmyk,
              usage: p.usage,
              ratioPct: p.ratioPct,
            }
          : s;
      }),
    };
  }

  return {
    ...mod,
    style: { ...mod.style, accentColor: accent },
    slots: mod.slots.map((s, idx) => {
      if (s.type !== 'text') return s;
      if (mod.definitionId === 'profile_card') {
        if (idx === 0) return { ...s, text: `${plan.characterName} · ${plan.englishName}` };
        if (idx === 1) return { ...s, text: plan.identity };
        if (idx === 3) return { ...s, text: plan.storyText };
      }
      if (mod.definitionId === 'profile_name') return { ...s, text: plan.characterName };
      if (mod.definitionId === 'profile_en_name') return { ...s, text: plan.englishName };
      if (mod.definitionId === 'profile_identity') return { ...s, text: plan.identity };
      if (mod.definitionId === 'profile_story') return { ...s, text: plan.storyText };
      if (mod.definitionId === 'narr_design_note') return { ...s, text: plan.designNoteText };
      if (mod.definitionId === 'narr_concept') return { ...s, text: plan.conceptText };
      if (mod.definitionId === 'char_hero') {
        return {
          ...s,
          text: `「${plan.characterName}」主视觉立绘 — ${plan.identity}`,
        };
      }
      return s;
    }),
  };
}

export const aiPlannerService: IAIPlannerService = new LocalAIPlannerService();
