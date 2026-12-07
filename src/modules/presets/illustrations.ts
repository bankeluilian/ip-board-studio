import type { Asset, AssetCategory } from '@/schemas/project';

export function svgToDataUrl(svg: string): string {
  let normalized = svg.trim();
  const vb = normalized.match(
    /viewBox=["']\s*0\s+0\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*["']/i,
  );
  if (vb && !/<svg[^>]*\bwidth=/i.test(normalized)) {
    normalized = normalized.replace(
      /<svg\b/i,
      `<svg width="${vb[1]}" height="${vb[2]}"`,
    );
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(normalized)}`;
}

function makeStickerSvg(bg: string, eyes: string, mouth: string, badge: string): string {
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
      <rect width="140" height="140" rx="12" fill="${bg}"/>
      <circle cx="70" cy="74" r="40" fill="#F8E6D2" stroke="#2A3B47" stroke-width="3"/>
      <path d="M30 68 C36 34 104 34 110 68 Z" fill="#2A3B47"/>
      <rect x="55" y="29" width="30" height="10" rx="3" fill="#2A3B47"/>
      ${eyes}
      ${mouth}
      <text x="108" y="28" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="bold" fill="#D46B2C">${badge}</text>
    </svg>
  `);
}

export const SAMPLE_SVGS = {
  heroMascot: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400">
      <rect width="320" height="400" fill="#F5F1E8"/>
      <circle cx="160" cy="185" r="118" fill="#EBE3D4"/>
      <path d="M105 335 C105 260 215 260 215 335 Z" fill="#2A3B47"/>
      <path d="M126 268 L160 315 L194 268 Z" fill="#D46B2C"/>
      <rect x="148" y="255" width="24" height="32" rx="6" fill="#F7E4CE"/>
      <circle cx="160" cy="176" r="64" fill="#F8E6D2" stroke="#2A3B47" stroke-width="3.5"/>
      <path d="M96 168 C98 112 222 112 224 168 C210 144 185 138 160 138 C135 138 110 144 96 168 Z" fill="#2A3B47"/>
      <rect x="130" y="92" width="60" height="28" rx="6" fill="#2A3B47"/>
      <rect x="138" y="102" width="44" height="6" rx="3" fill="#D46B2C"/>
      <circle cx="138" cy="182" r="7" fill="#2A3B47"/>
      <circle cx="182" cy="182" r="7" fill="#2A3B47"/>
      <circle cx="140" cy="180" r="2.2" fill="#FFFFFF"/>
      <circle cx="184" cy="180" r="2.2" fill="#FFFFFF"/>
      <ellipse cx="124" cy="196" rx="9" ry="5" fill="#E89A79" opacity="0.55"/>
      <ellipse cx="196" cy="196" rx="9" ry="5" fill="#E89A79" opacity="0.55"/>
      <path d="M150 202 Q160 212 170 202" fill="none" stroke="#2A3B47" stroke-width="3" stroke-linecap="round"/>
      <rect x="206" y="274" width="28" height="44" rx="4" fill="#C99E52" stroke="#2A3B47" stroke-width="2.5"/>
      <line x1="214" y1="286" x2="226" y2="286" stroke="#2A3B47" stroke-width="2"/>
      <line x1="214" y1="296" x2="226" y2="296" stroke="#2A3B47" stroke-width="2"/>
      <text x="160" y="376" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#6E7178" letter-spacing="2">XIAO HUIWENG · HERO</text>
    </svg>
  `),
  turnFront: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 240">
      <rect width="180" height="240" fill="#FAF8F4"/>
      <line x1="16" y1="44" x2="164" y2="44" stroke="#E1DFD8" stroke-dasharray="3 3"/>
      <line x1="16" y1="128" x2="164" y2="128" stroke="#E1DFD8" stroke-dasharray="3 3"/>
      <line x1="16" y1="208" x2="164" y2="208" stroke="#E1DFD8" stroke-dasharray="3 3"/>
      <rect x="66" y="42" width="48" height="16" rx="4" fill="#2A3B47"/>
      <circle cx="90" cy="86" r="34" fill="#F8E6D2" stroke="#2A3B47" stroke-width="2.5"/>
      <path d="M56 80 C60 50 120 50 124 80 Z" fill="#2A3B47"/>
      <circle cx="78" cy="88" r="4" fill="#2A3B47"/>
      <circle cx="102" cy="88" r="4" fill="#2A3B47"/>
      <path d="M62 128 L118 128 L126 196 L54 196 Z" fill="#2A3B47"/>
      <path d="M74 128 L90 156 L106 128 Z" fill="#D46B2C"/>
      <rect x="70" y="196" width="14" height="14" rx="3" fill="#5A5D64"/>
      <rect x="96" y="196" width="14" height="14" rx="3" fill="#5A5D64"/>
    </svg>
  `),
  turnSide: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 240">
      <rect width="180" height="240" fill="#FAF8F4"/>
      <line x1="16" y1="44" x2="164" y2="44" stroke="#E1DFD8" stroke-dasharray="3 3"/>
      <line x1="16" y1="128" x2="164" y2="128" stroke="#E1DFD8" stroke-dasharray="3 3"/>
      <line x1="16" y1="208" x2="164" y2="208" stroke="#E1DFD8" stroke-dasharray="3 3"/>
      <rect x="70" y="42" width="40" height="16" rx="4" fill="#2A3B47"/>
      <circle cx="92" cy="86" r="33" fill="#F8E6D2" stroke="#2A3B47" stroke-width="2.5"/>
      <path d="M58 84 C60 50 112 52 118 76 C100 68 82 74 74 106 C64 102 58 94 58 84 Z" fill="#2A3B47"/>
      <circle cx="108" cy="88" r="4" fill="#2A3B47"/>
      <path d="M72 128 L110 128 L116 196 L66 196 Z" fill="#2A3B47"/>
      <rect x="86" y="138" width="18" height="44" rx="6" fill="#D46B2C"/>
      <rect x="82" y="196" width="16" height="14" rx="3" fill="#5A5D64"/>
    </svg>
  `),
  turnBack: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 240">
      <rect width="180" height="240" fill="#FAF8F4"/>
      <line x1="16" y1="44" x2="164" y2="44" stroke="#E1DFD8" stroke-dasharray="3 3"/>
      <line x1="16" y1="128" x2="164" y2="128" stroke="#E1DFD8" stroke-dasharray="3 3"/>
      <line x1="16" y1="208" x2="164" y2="208" stroke="#E1DFD8" stroke-dasharray="3 3"/>
      <rect x="66" y="42" width="48" height="16" rx="4" fill="#2A3B47"/>
      <circle cx="90" cy="86" r="34" fill="#2A3B47"/>
      <rect x="82" y="58" width="16" height="8" rx="2" fill="#D46B2C"/>
      <path d="M62 128 L118 128 L126 196 L54 196 Z" fill="#2A3B47"/>
      <circle cx="90" cy="158" r="14" fill="none" stroke="#C99E52" stroke-width="2.5"/>
      <rect x="70" y="196" width="14" height="14" rx="3" fill="#5A5D64"/>
      <rect x="96" y="196" width="14" height="14" rx="3" fill="#5A5D64"/>
    </svg>
  `),
  detailHeadpiece: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
      <rect width="160" height="120" fill="#F6F2EA"/>
      <rect x="34" y="34" width="92" height="44" rx="10" fill="#2A3B47"/>
      <rect x="44" y="48" width="72" height="10" rx="4" fill="#D46B2C"/>
      <circle cx="80" cy="53" r="10" fill="#C99E52"/>
    </svg>
  `),
  detailFabric: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
      <rect width="160" height="120" fill="#F6F2EA"/>
      <rect x="20" y="20" width="120" height="80" rx="6" fill="#263440"/>
      <path d="M35 60 Q60 35 85 60 T135 60" fill="none" stroke="#C99E52" stroke-width="3"/>
      <path d="M35 80 Q60 55 85 80 T135 80" fill="none" stroke="#D46B2C" stroke-width="2.5"/>
    </svg>
  `),
  detailProp: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">
      <rect width="160" height="120" fill="#F6F2EA"/>
      <rect x="52" y="24" width="56" height="72" rx="6" fill="#C99E52" stroke="#2A3B47" stroke-width="3"/>
      <rect x="64" y="38" width="32" height="8" rx="2" fill="#2A3B47"/>
      <rect x="64" y="54" width="32" height="6" rx="2" fill="#2A3B47"/>
      <circle cx="80" cy="78" r="8" fill="#D46B2C"/>
    </svg>
  `),
  stickerHappy: makeStickerSvg('#FAF4EC', '<path d="M48 74 Q56 64 64 74" fill="none" stroke="#2A3B47" stroke-width="3" stroke-linecap="round"/><path d="M76 74 Q84 64 92 74" fill="none" stroke="#2A3B47" stroke-width="3" stroke-linecap="round"/>', '<path d="M56 88 Q70 100 84 88 Z" fill="#D46B2C"/>', '耶!'),
  stickerLike: makeStickerSvg('#F2F6F3', '<circle cx="56" cy="74" r="4.5" fill="#2A3B47"/><path d="M76 74 Q84 68 92 74" fill="none" stroke="#2A3B47" stroke-width="3" stroke-linecap="round"/>', '<path d="M60 90 Q70 96 80 88" fill="none" stroke="#2A3B47" stroke-width="2.8" stroke-linecap="round"/>', '赞'),
  stickerThink: makeStickerSvg('#F3F5F8', '<circle cx="56" cy="72" r="4.5" fill="#2A3B47"/><circle cx="84" cy="72" r="4.5" fill="#2A3B47"/>', '<line x1="62" y1="90" x2="78" y2="90" stroke="#2A3B47" stroke-width="2.8" stroke-linecap="round"/>', '?'),
  stickerCheer: makeStickerSvg('#FAF0EA', '<path d="M48 70 L62 76 L48 80" fill="none" stroke="#2A3B47" stroke-width="2.8" stroke-linecap="round"/><path d="M92 70 L78 76 L92 80" fill="none" stroke="#2A3B47" stroke-width="2.8" stroke-linecap="round"/>', '<circle cx="70" cy="91" r="6" fill="#D46B2C"/>', '冲'),
  stickerSleepy: makeStickerSvg('#F4F2EE', '<line x1="48" y1="76" x2="62" y2="76" stroke="#2A3B47" stroke-width="2.8"/><line x1="78" y1="76" x2="92" y2="76" stroke="#2A3B47" stroke-width="2.8"/>', '<ellipse cx="70" cy="91" rx="4" ry="5" fill="#D46B2C"/>', 'Zzz'),
  stickerGoodnight: makeStickerSvg('#EEEFF4', '<path d="M48 76 Q55 82 62 76" fill="none" stroke="#2A3B47" stroke-width="2.8"/><path d="M78 76 Q85 82 92 76" fill="none" stroke="#2A3B47" stroke-width="2.8"/>', '<path d="M63 90 Q70 94 77 90" fill="none" stroke="#2A3B47" stroke-width="2.5"/>', '安'),
  merchProduct: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 220">
      <rect width="260" height="220" fill="#EFECE6"/>
      <ellipse cx="130" cy="176" rx="76" ry="14" fill="#D8D3C8"/>
      <rect x="82" y="54" width="96" height="118" rx="10" fill="#FFFFFF" stroke="#D2CFC7" stroke-width="2"/>
      <rect x="96" y="70" width="68" height="68" rx="34" fill="#F7ECE4"/>
      <circle cx="130" cy="102" r="22" fill="#D46B2C"/>
      <rect x="104" y="148" width="52" height="8" rx="4" fill="#2A3B47"/>
    </svg>
  `),
  merchPackage: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200">
      <rect width="220" height="200" fill="#F3EFE6"/>
      <polygon points="48,58 110,34 172,58 172,148 110,172 48,148" fill="#FFFFFF" stroke="#2A3B47" stroke-width="2.5"/>
      <polygon points="110,34 172,58 172,148 110,172" fill="#F7ECE4"/>
      <circle cx="110" cy="96" r="26" fill="#D46B2C"/>
      <circle cx="110" cy="94" r="16" fill="#F8E6D2"/>
    </svg>
  `),
  merchBadge: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
      <rect width="180" height="180" fill="#ECEAE3"/>
      <circle cx="90" cy="90" r="64" fill="#FFFFFF" stroke="#C99E52" stroke-width="6"/>
      <circle cx="90" cy="90" r="54" fill="#263440"/>
      <circle cx="90" cy="86" r="24" fill="#F8E6D2"/>
      <path d="M66 82 C70 60 110 60 114 82 Z" fill="#2A3B47"/>
      <rect x="74" y="114" width="32" height="8" rx="4" fill="#D46B2C"/>
    </svg>
  `),
  merchKeychain: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
      <rect width="180" height="180" fill="#EFECE6"/>
      <circle cx="90" cy="36" r="14" fill="none" stroke="#C99E52" stroke-width="4"/>
      <rect x="52" y="54" width="76" height="96" rx="18" fill="#FFFFFF" stroke="#D2CFC7" stroke-width="2.5"/>
      <circle cx="90" cy="98" r="24" fill="#F8E6D2" stroke="#2A3B47" stroke-width="2.5"/>
      <path d="M66 94 C70 72 110 72 114 94 Z" fill="#2A3B47"/>
      <rect x="70" y="128" width="40" height="8" rx="4" fill="#D46B2C"/>
    </svg>
  `),
  brandPoster: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 300">
      <rect width="240" height="300" fill="#263440"/>
      <rect x="18" y="18" width="204" height="264" fill="none" stroke="#D46B2C" stroke-width="2"/>
      <circle cx="120" cy="140" r="64" fill="#D46B2C" opacity="0.9"/>
      <circle cx="120" cy="134" r="40" fill="#F8E6D2"/>
      <rect x="44" y="226" width="152" height="12" rx="2" fill="#FAF8F4"/>
      <rect x="72" y="248" width="96" height="6" rx="2" fill="#C99E52"/>
    </svg>
  `),
  brandSpace: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 180">
      <rect width="280" height="180" fill="#EFECE5"/>
      <rect x="24" y="28" width="232" height="124" rx="6" fill="#FFFFFF" stroke="#D2CFC7" stroke-width="2"/>
      <rect x="24" y="28" width="232" height="28" fill="#263440"/>
      <circle cx="92" cy="108" r="28" fill="#D46B2C"/>
      <circle cx="92" cy="104" r="18" fill="#F8E6D2"/>
      <rect x="148" y="80" width="82" height="58" rx="4" fill="#F5F1E8" stroke="#D46B2C" stroke-width="1.5"/>
      <rect x="160" y="96" width="58" height="8" rx="2" fill="#263440"/>
      <rect x="160" y="112" width="40" height="6" rx="2" fill="#5D8A78"/>
    </svg>
  `),
  cultureElement1: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
      <rect width="180" height="140" fill="#FAF6EE"/>
      <path d="M25 90 Q90 35 155 90" fill="none" stroke="#2A3B47" stroke-width="4"/>
      <path d="M40 90 L40 116 L140 116 L140 90" fill="none" stroke="#8C5347" stroke-width="3"/>
      <rect x="76" y="72" width="28" height="24" fill="#D46B2C" opacity="0.8"/>
    </svg>
  `),
  cultureElement2: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
      <rect width="180" height="140" fill="#FAF6EE"/>
      <circle cx="90" cy="70" r="42" fill="none" stroke="#D46B2C" stroke-width="2.5" stroke-dasharray="5 3"/>
      <polygon points="90,36 124,96 56,96" fill="none" stroke="#2A3B47" stroke-width="3"/>
      <rect x="76" y="64" width="28" height="12" rx="3" fill="#C99E52"/>
    </svg>
  `),
  cultureElement3: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
      <rect width="180" height="140" fill="#FAF6EE"/>
      <rect x="64" y="34" width="52" height="20" rx="5" fill="#2A3B47"/>
      <rect x="72" y="41" width="36" height="6" rx="2" fill="#D46B2C"/>
      <circle cx="90" cy="84" r="30" fill="#F8E6D2" stroke="#2A3B47" stroke-width="2.5"/>
    </svg>
  `),
};

export interface SampleAssetEntry {
  id: string;
  name: string;
  category: AssetCategory;
  isMasterLocked: boolean;
  dataUrl: string;
  width: number;
  height: number;
}

export const SAMPLE_ASSET_ENTRIES: SampleAssetEntry[] = [
  { id: 'asset_sample_hero', name: '小晦翁_主视觉立绘.svg', category: 'master', isMasterLocked: true, dataUrl: SAMPLE_SVGS.heroMascot, width: 320, height: 400 },
  { id: 'asset_sample_turn_f', name: '三视图_正面.svg', category: 'turnaround', isMasterLocked: false, dataUrl: SAMPLE_SVGS.turnFront, width: 180, height: 240 },
  { id: 'asset_sample_turn_s', name: '三视图_侧面.svg', category: 'turnaround', isMasterLocked: false, dataUrl: SAMPLE_SVGS.turnSide, width: 180, height: 240 },
  { id: 'asset_sample_turn_b', name: '三视图_背面.svg', category: 'turnaround', isMasterLocked: false, dataUrl: SAMPLE_SVGS.turnBack, width: 180, height: 240 },
  { id: 'asset_sample_det_head', name: '细节_冠饰发簪.svg', category: 'turnaround', isMasterLocked: false, dataUrl: SAMPLE_SVGS.detailHeadpiece, width: 160, height: 120 },
  { id: 'asset_sample_det_fabric', name: '细节_服饰暗纹.svg', category: 'pattern', isMasterLocked: false, dataUrl: SAMPLE_SVGS.detailFabric, width: 160, height: 120 },
  { id: 'asset_sample_det_prop', name: '细节_竹简印章.svg', category: 'turnaround', isMasterLocked: false, dataUrl: SAMPLE_SVGS.detailProp, width: 160, height: 120 },
  { id: 'asset_sample_st_1', name: '表情_开心.svg', category: 'expression', isMasterLocked: false, dataUrl: SAMPLE_SVGS.stickerHappy, width: 140, height: 140 },
  { id: 'asset_sample_st_2', name: '表情_点赞.svg', category: 'expression', isMasterLocked: false, dataUrl: SAMPLE_SVGS.stickerLike, width: 140, height: 140 },
  { id: 'asset_sample_st_3', name: '表情_思考.svg', category: 'expression', isMasterLocked: false, dataUrl: SAMPLE_SVGS.stickerThink, width: 140, height: 140 },
  { id: 'asset_sample_st_4', name: '表情_加油.svg', category: 'expression', isMasterLocked: false, dataUrl: SAMPLE_SVGS.stickerCheer, width: 140, height: 140 },
  { id: 'asset_sample_st_5', name: '表情_摸鱼.svg', category: 'expression', isMasterLocked: false, dataUrl: SAMPLE_SVGS.stickerSleepy, width: 140, height: 140 },
  { id: 'asset_sample_st_6', name: '表情_晚安.svg', category: 'expression', isMasterLocked: false, dataUrl: SAMPLE_SVGS.stickerGoodnight, width: 140, height: 140 },
  { id: 'asset_sample_merch_prod', name: '文创_潮玩摆件.svg', category: 'merchandise', isMasterLocked: false, dataUrl: SAMPLE_SVGS.merchProduct, width: 260, height: 220 },
  { id: 'asset_sample_merch_pkg', name: '文创_礼盒包装.svg', category: 'merchandise', isMasterLocked: false, dataUrl: SAMPLE_SVGS.merchPackage, width: 220, height: 200 },
  { id: 'asset_sample_merch_badge', name: '文创_烤漆徽章.svg', category: 'merchandise', isMasterLocked: false, dataUrl: SAMPLE_SVGS.merchBadge, width: 180, height: 180 },
  { id: 'asset_sample_merch_key', name: '文创_亚克力挂件.svg', category: 'merchandise', isMasterLocked: false, dataUrl: SAMPLE_SVGS.merchKeychain, width: 180, height: 180 },
  { id: 'asset_sample_brand_poster', name: '品牌_主宣海报.svg', category: 'reference', isMasterLocked: false, dataUrl: SAMPLE_SVGS.brandPoster, width: 240, height: 300 },
  { id: 'asset_sample_brand_space', name: '品牌_快闪美陈.svg', category: 'reference', isMasterLocked: false, dataUrl: SAMPLE_SVGS.brandSpace, width: 280, height: 180 },
  { id: 'asset_sample_cul_1', name: '文化_原型飞檐.svg', category: 'pattern', isMasterLocked: false, dataUrl: SAMPLE_SVGS.cultureElement1, width: 180, height: 140 },
  { id: 'asset_sample_cul_2', name: '文化_几何提炼.svg', category: 'pattern', isMasterLocked: false, dataUrl: SAMPLE_SVGS.cultureElement2, width: 180, height: 140 },
  { id: 'asset_sample_cul_3', name: '文化_头冠转译.svg', category: 'pattern', isMasterLocked: false, dataUrl: SAMPLE_SVGS.cultureElement3, width: 180, height: 140 },
];

export function buildSampleAssetsForProject(projectId: string): Asset[] {
  const now = Date.now();
  return SAMPLE_ASSET_ENTRIES.map((entry, idx) => ({
    id: entry.id,
    projectId,
    name: entry.name,
    category: entry.category,
    isMasterLocked: entry.isMasterLocked,
    mimeType: 'image/svg+xml',
    width: entry.width,
    height: entry.height,
    dataUrl: entry.dataUrl,
    createdAt: now - (SAMPLE_ASSET_ENTRIES.length - idx) * 1000,
  }));
}
