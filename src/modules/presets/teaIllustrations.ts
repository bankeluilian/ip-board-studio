import type { Asset } from '@/schemas/project';
import { svgToDataUrl, type SampleAssetEntry } from './illustrations';

function makeTeaFace(
  bg: string,
  eyes: string,
  mouth: string,
  accent: string,
  width = 120,
  height = 120,
): string {
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
      <rect width="${width}" height="${height}" rx="12" fill="${bg}"/>
      <circle cx="${width / 2}" cy="${height * 0.54}" r="34" fill="#FCECD9" stroke="#3B4E37" stroke-width="2.2"/>
      <circle cx="30" cy="36" r="12" fill="#E9DFC4" stroke="#3B4E37" stroke-width="1.8"/>
      <circle cx="90" cy="36" r="12" fill="#E9DFC4" stroke="#3B4E37" stroke-width="1.8"/>
      <path d="M26 56 C32 24 88 24 94 56 C82 38 68 35 60 35 C52 35 38 38 26 56 Z" fill="#EFE4C6" stroke="#3B4E37" stroke-width="1.8"/>
      <ellipse cx="34" cy="40" rx="6" ry="3.5" fill="#6BA96B"/>
      <circle cx="88" cy="42" r="5" fill="#FFFFFF" stroke="#6BA96B" stroke-width="1.5"/>
      ${eyes}
      ${mouth}
      ${accent}
    </svg>
  `);
}

function makeTeaAction(prop: string, badge: string): string {
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 170">
      <rect width="130" height="170" rx="10" fill="#F8F9F1"/>
      <ellipse cx="65" cy="148" rx="34" ry="7" fill="#DCE6CE"/>
      <circle cx="42" cy="40" r="10" fill="#EDE1C2" stroke="#3B4E37" stroke-width="1.8"/>
      <circle cx="88" cy="40" r="10" fill="#EDE1C2" stroke="#3B4E37" stroke-width="1.8"/>
      <circle cx="65" cy="54" r="24" fill="#FCECD9" stroke="#3B4E37" stroke-width="2"/>
      <path d="M41 50 C45 26 85 26 89 50 Z" fill="#EFE4C6" stroke="#3B4E37" stroke-width="1.6"/>
      <circle cx="57" cy="56" r="3" fill="#3B4E37"/>
      <circle cx="73" cy="56" r="3" fill="#3B4E37"/>
      <path d="M59 64 Q65 69 71 64" fill="none" stroke="#D4745E" stroke-width="2" stroke-linecap="round"/>
      <path d="M47 82 L83 82 L94 134 L36 134 Z" fill="#89BC74" stroke="#3B4E37" stroke-width="2"/>
      <path d="M54 82 L65 104 L76 82" fill="#F8F4E9"/>
      <rect x="48" y="102" width="34" height="6" rx="3" fill="#E8C97A"/>
      ${prop}
      <text x="65" y="160" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="bold" fill="#3B4E37">${badge}</text>
    </svg>
  `);
}

function makeTeaTurnView(mode: 'front' | 'side' | 'back'): string {
  const faceDetail =
    mode === 'front'
      ? '<circle cx="71" cy="60" r="3.2" fill="#3B4E37"/><circle cx="89" cy="60" r="3.2" fill="#3B4E37"/><path d="M75 68 Q80 72 85 68" fill="none" stroke="#D4745E" stroke-width="2" stroke-linecap="round"/>'
      : mode === 'side'
        ? '<circle cx="94" cy="60" r="3.2" fill="#3B4E37"/><path d="M92 68 Q97 70 98 67" fill="none" stroke="#D4745E" stroke-width="1.8" stroke-linecap="round"/>'
        : '<circle cx="80" cy="56" r="24" fill="#EFE4C6" stroke="#3B4E37" stroke-width="2"/><circle cx="80" cy="40" r="6" fill="#FFFFFF" stroke="#6BA96B" stroke-width="1.6"/>';
  const body =
    mode === 'side'
      ? '<path d="M68 86 L92 86 L98 158 L62 158 Z" fill="#89BC74" stroke="#3B4E37" stroke-width="2"/><path d="M76 92 L106 106 L102 114 L72 100 Z" fill="#E8C97A"/>'
      : '<path d="M56 86 L104 86 L116 158 L44 158 Z" fill="#89BC74" stroke="#3B4E37" stroke-width="2"/><path d="M66 86 L80 112 L94 86" fill="#F8F4E9"/><rect x="56" y="108" width="48" height="7" rx="3" fill="#E8C97A"/>';
  return svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 210">
      <rect width="160" height="210" fill="#FBFDF7"/>
      <line x1="14" y1="30" x2="146" y2="30" stroke="#DCE6CE" stroke-dasharray="3 3"/>
      <line x1="14" y1="86" x2="146" y2="86" stroke="#DCE6CE" stroke-dasharray="3 3"/>
      <line x1="14" y1="166" x2="146" y2="166" stroke="#DCE6CE" stroke-dasharray="3 3"/>
      <circle cx="52" cy="40" r="12" fill="#EDE1C2" stroke="#3B4E37" stroke-width="1.8"/>
      <circle cx="108" cy="40" r="12" fill="#EDE1C2" stroke="#3B4E37" stroke-width="1.8"/>
      <circle cx="80" cy="56" r="25" fill="#FCECD9" stroke="#3B4E37" stroke-width="2"/>
      ${mode !== 'back' ? '<path d="M55 50 C60 28 100 28 105 50 Z" fill="#EFE4C6" stroke="#3B4E37" stroke-width="1.6"/>' : ''}
      <ellipse cx="56" cy="36" rx="7" ry="4" fill="#6BA96B"/>
      <circle cx="106" cy="38" r="5.5" fill="#FFFFFF" stroke="#6BA96B" stroke-width="1.6"/>
      ${faceDetail}
      ${body}
      <rect x="64" y="158" width="11" height="16" rx="4" fill="#6BA96B" stroke="#3B4E37" stroke-width="1.5"/>
      <rect x="85" y="158" width="11" height="16" rx="4" fill="#6BA96B" stroke="#3B4E37" stroke-width="1.5"/>
    </svg>
  `);
}

export const TEA_SVG = {
  heroBanner: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 200">
      <rect width="360" height="200" fill="#E6F1E5"/>
      <path d="M0 130 Q80 95 160 124 T360 112 L360 200 L0 200 Z" fill="#B9D98A" opacity="0.75"/>
      <path d="M0 154 Q110 126 220 150 T360 140 L360 200 L0 200 Z" fill="#6BA96B" opacity="0.85"/>
      <rect x="296" y="24" width="38" height="72" rx="14" fill="#F8F4E9" stroke="#8F7347" stroke-width="2.5"/>
      <text x="315" y="48" text-anchor="middle" font-family="serif" font-size="14" font-weight="bold" fill="#2F422D">茶</text>
      <text x="315" y="66" text-anchor="middle" font-family="serif" font-size="14" font-weight="bold" fill="#2F422D">乡</text>
      <text x="315" y="84" text-anchor="middle" font-family="serif" font-size="14" font-weight="bold" fill="#2F422D">记</text>
      <circle cx="144" cy="56" r="16" fill="#EDE1C2" stroke="#3B4E37" stroke-width="2"/>
      <circle cx="216" cy="56" r="16" fill="#EDE1C2" stroke="#3B4E37" stroke-width="2"/>
      <circle cx="180" cy="78" r="36" fill="#FCECD9" stroke="#3B4E37" stroke-width="2.5"/>
      <path d="M144 70 C150 38 210 38 216 70 Z" fill="#EFE4C6" stroke="#3B4E37" stroke-width="2"/>
      <circle cx="166" cy="82" r="4.5" fill="#3B4E37"/>
      <circle cx="194" cy="82" r="4.5" fill="#3B4E37"/>
      <circle cx="167" cy="80" r="1.5" fill="#FFFFFF"/>
      <circle cx="195" cy="80" r="1.5" fill="#FFFFFF"/>
      <path d="M172 93 Q180 100 188 93" fill="#E07B67"/>
      <path d="M150 116 L210 116 L228 178 L132 178 Z" fill="#89BC74" stroke="#3B4E37" stroke-width="2.2"/>
      <ellipse cx="180" cy="144" rx="22" ry="15" fill="#C99E52" stroke="#3B4E37" stroke-width="2"/>
      <ellipse cx="180" cy="138" rx="18" ry="8" fill="#6BA96B"/>
      <circle cx="268" cy="160" r="20" fill="#FFFDF8" stroke="#3B4E37" stroke-width="2"/>
      <polygon points="254,144 260,128 268,142" fill="#6BA96B"/>
      <polygon points="282,144 276,128 268,142" fill="#6BA96B"/>
      <circle cx="262" cy="158" r="2.2" fill="#3B4E37"/>
      <circle cx="274" cy="158" r="2.2" fill="#3B4E37"/>
      <circle cx="146" cy="48" r="8" fill="#FFFFFF" stroke="#6BA96B" stroke-width="2"/>
      <circle cx="214" cy="48" r="8" fill="#FFFFFF" stroke="#6BA96B" stroke-width="2"/>
    </svg>
  `),
  portrait: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <rect width="160" height="160" fill="#EDF4E6"/>
      <ellipse cx="80" cy="140" rx="64" ry="26" fill="#89BC74"/>
      <circle cx="48" cy="52" r="14" fill="#EDE1C2" stroke="#3B4E37" stroke-width="2"/>
      <circle cx="112" cy="52" r="14" fill="#EDE1C2" stroke="#3B4E37" stroke-width="2"/>
      <circle cx="80" cy="74" r="34" fill="#FCECD9" stroke="#3B4E37" stroke-width="2.4"/>
      <path d="M46 68 C52 38 108 38 114 68 Z" fill="#EFE4C6" stroke="#3B4E37" stroke-width="2"/>
      <circle cx="67" cy="78" r="4" fill="#3B4E37"/>
      <circle cx="93" cy="78" r="4" fill="#3B4E37"/>
      <path d="M74 90 Q80 95 86 90" fill="none" stroke="#D4745E" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="114" cy="52" r="7" fill="#FFFFFF" stroke="#6BA96B" stroke-width="1.8"/>
      <circle cx="48" cy="126" r="16" fill="#FFFDF8" stroke="#3B4E37" stroke-width="1.8"/>
    </svg>
  `),
  inspSprout: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <rect width="120" height="120" fill="#EBF4E2"/>
      <path d="M60 98 L60 54" stroke="#4D7E42" stroke-width="4" stroke-linecap="round"/>
      <path d="M60 66 Q30 50 32 30 Q54 34 60 66 Z" fill="#6BA96B"/>
      <path d="M60 58 Q88 38 92 22 Q68 24 60 58 Z" fill="#B9D98A"/>
    </svg>
  `),
  inspFlower: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <rect width="120" height="120" fill="#EFF5EA"/>
      <circle cx="60" cy="36" r="16" fill="#FFFFFF" stroke="#C5D5BA" stroke-width="1.5"/>
      <circle cx="82" cy="54" r="16" fill="#FFFFFF" stroke="#C5D5BA" stroke-width="1.5"/>
      <circle cx="74" cy="80" r="16" fill="#FFFFFF" stroke="#C5D5BA" stroke-width="1.5"/>
      <circle cx="46" cy="80" r="16" fill="#FFFFFF" stroke="#C5D5BA" stroke-width="1.5"/>
      <circle cx="38" cy="54" r="16" fill="#FFFFFF" stroke="#C5D5BA" stroke-width="1.5"/>
      <circle cx="60" cy="60" r="12" fill="#E8C97A"/>
    </svg>
  `),
  inspBasket: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <rect width="120" height="120" fill="#F4F0E4"/>
      <path d="M36 48 Q60 20 84 48" fill="none" stroke="#8E6C40" stroke-width="4"/>
      <path d="M30 48 L90 48 L82 94 L38 94 Z" fill="#CFA463" stroke="#6E522B" stroke-width="2.5"/>
      <ellipse cx="60" cy="48" rx="26" ry="9" fill="#6BA96B"/>
    </svg>
  `),
  inspGarment: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <rect width="120" height="120" fill="#F2F6EC"/>
      <path d="M20 90 Q60 36 100 72 L100 110 L20 110 Z" fill="#B9D98A" opacity="0.8"/>
      <path d="M10 64 Q56 96 110 42" fill="none" stroke="#6BA96B" stroke-width="12" stroke-linecap="round"/>
      <path d="M24 34 Q70 72 104 26" fill="none" stroke="#E8C97A" stroke-width="6" stroke-linecap="round"/>
    </svg>
  `),
  inspTerrace: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <rect width="120" height="120" fill="#D8E8E7"/>
      <path d="M0 48 Q60 28 120 48 L120 120 L0 120 Z" fill="#B9D98A"/>
      <path d="M0 68 Q60 48 120 68 L120 120 L0 120 Z" fill="#6BA96B"/>
      <path d="M0 90 Q60 72 120 90 L120 120 L0 120 Z" fill="#4B834D"/>
    </svg>
  `),
  inspCloud: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <rect width="120" height="120" fill="#F8F4E9"/>
      <path d="M26 70 Q26 52 44 52 Q52 38 70 42 Q86 42 90 58 Q102 60 100 74 Q98 84 84 84 L36 84 Q24 84 26 70 Z" fill="#D8E8E7" stroke="#6BA96B" stroke-width="2.5"/>
    </svg>
  `),
  turnFront: makeTeaTurnView('front'),
  turnSide: makeTeaTurnView('side'),
  turnBack: makeTeaTurnView('back'),
  expHappy: makeTeaFace('#F5FAEE', '<path d="M44 54 Q50 46 56 54" fill="none" stroke="#3B4E37" stroke-width="2.5"/><path d="M64 54 Q70 46 76 54" fill="none" stroke="#3B4E37" stroke-width="2.5"/>', '<path d="M52 67 Q60 77 68 67 Z" fill="#DF7861"/>', '<circle cx="42" cy="63" r="4" fill="#F4A593" opacity="0.6"/><circle cx="78" cy="63" r="4" fill="#F4A593" opacity="0.6"/>'),
  expSurprise: makeTeaFace('#FBF7EC', '<circle cx="50" cy="54" r="4.5" fill="#3B4E37"/><circle cx="70" cy="54" r="4.5" fill="#3B4E37"/>', '<circle cx="60" cy="69" r="5" fill="#DF7861"/>', '<text x="95" y="28" font-size="14" font-weight="bold" fill="#D97B48">!</text>'),
  expCurious: makeTeaFace('#EEF5F2', '<circle cx="50" cy="54" r="4" fill="#3B4E37"/><circle cx="70" cy="53" r="4.8" fill="#3B4E37"/>', '<ellipse cx="60" cy="69" rx="3.5" ry="2.5" fill="#3B4E37"/>', '<text x="94" y="28" font-size="14" font-weight="bold" fill="#6BA96B">?</text>'),
  expThink: makeTeaFace('#F4F6EC', '<line x1="45" y1="54" x2="55" y2="54" stroke="#3B4E37" stroke-width="2.4"/><circle cx="70" cy="54" r="4" fill="#3B4E37"/>', '<line x1="55" y1="69" x2="65" y2="69" stroke="#3B4E37" stroke-width="2.2"/>', '<circle cx="96" cy="24" r="4" fill="#D8E8E7"/>'),
  expAngry: makeTeaFace('#FDF2EE', '<line x1="44" y1="48" x2="55" y2="54" stroke="#3B4E37" stroke-width="2.4"/><line x1="76" y1="48" x2="65" y2="54" stroke="#3B4E37" stroke-width="2.4"/><circle cx="50" cy="56" r="3.5" fill="#3B4E37"/><circle cx="70" cy="56" r="3.5" fill="#3B4E37"/>', '<path d="M53 71 Q60 66 67 71" fill="none" stroke="#3B4E37" stroke-width="2.2"/>', '<path d="M90 24 L98 20 L95 28 Z" fill="#D96850"/>'),
  expShy: makeTeaFace('#F7F5EE', '<path d="M44 55 Q50 59 56 55" fill="none" stroke="#3B4E37" stroke-width="2.2"/><path d="M64 55 Q70 59 76 55" fill="none" stroke="#3B4E37" stroke-width="2.2"/>', '<path d="M54 69 Q60 66 66 69" fill="none" stroke="#3B4E37" stroke-width="2"/>', '<ellipse cx="44" cy="64" rx="5" ry="3" fill="#F29E8B" opacity="0.65"/><ellipse cx="76" cy="64" rx="5" ry="3" fill="#F29E8B" opacity="0.65"/>'),
  expContent: makeTeaFace('#F2F7EC', '<path d="M45 55 Q50 51 55 55" fill="none" stroke="#3B4E37" stroke-width="2.3"/><path d="M65 55 Q70 51 75 55" fill="none" stroke="#3B4E37" stroke-width="2.3"/>', '<path d="M54 67 Q60 72 66 67" fill="none" stroke="#DF7861" stroke-width="2.2"/>', '<path d="M48 80 Q60 88 72 80 Z" fill="#6BA96B"/>'),
  expSleepy: makeTeaFace('#EEF3F1', '<line x1="45" y1="56" x2="55" y2="56" stroke="#3B4E37" stroke-width="2.2"/><line x1="65" y1="56" x2="75" y2="56" stroke="#3B4E37" stroke-width="2.2"/>', '<circle cx="60" cy="69" r="3" fill="#DF7861"/>', '<text x="92" y="28" font-size="11" font-weight="bold" fill="#6E7B68">Zz</text>'),
  actPick: makeTeaAction('<ellipse cx="92" cy="110" rx="14" ry="10" fill="#CFA463" stroke="#3B4E37" stroke-width="1.6"/>', '采茶'),
  actBrew: makeTeaAction('<ellipse cx="65" cy="122" rx="22" ry="9" fill="#5A6358" stroke="#3B4E37" stroke-width="1.5"/>', '制茶'),
  actTaste: makeTeaAction('<rect x="55" y="102" width="20" height="14" rx="4" fill="#FFFFFF" stroke="#6BA96B" stroke-width="2"/>', '品茶'),
  actTravel: makeTeaAction('<ellipse cx="65" cy="24" rx="34" ry="10" fill="#E8C97A" stroke="#8F7347" stroke-width="1.5"/>', '旅行'),
  actShare: makeTeaAction('<circle cx="96" cy="124" r="13" fill="#FFFFFF" stroke="#3B4E37" stroke-width="1.6"/>', '分享'),
  patLeaf: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect width="120" height="90" fill="#FAFBF4"/><path d="M28 64 Q60 14 94 28 Q82 72 28 64 Z" fill="#6BA96B"/><line x1="30" y1="62" x2="88" y2="30" stroke="#F8F4E9" stroke-width="2"/></svg>'),
  patFlower: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect width="120" height="90" fill="#FAFBF4"/><circle cx="60" cy="28" r="12" fill="#B9D98A"/><circle cx="76" cy="44" r="12" fill="#B9D98A"/><circle cx="60" cy="60" r="12" fill="#B9D98A"/><circle cx="44" cy="44" r="12" fill="#B9D98A"/><circle cx="60" cy="44" r="8" fill="#E8C97A"/></svg>'),
  patCloud: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect width="120" height="90" fill="#FAFBF4"/><path d="M24 58 Q30 34 52 40 Q68 24 84 42 Q98 44 96 60 Z" fill="none" stroke="#6BA96B" stroke-width="3"/></svg>'),
  patTerrace: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect width="120" height="90" fill="#FAFBF4"/><path d="M16 68 Q60 38 104 68" fill="none" stroke="#6BA96B" stroke-width="4"/><path d="M22 54 Q60 26 98 54" fill="none" stroke="#B9D98A" stroke-width="4"/><path d="M30 40 Q60 18 90 40" fill="none" stroke="#6BA96B" stroke-width="3"/></svg>'),
  patKnot: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90"><rect width="120" height="90" fill="#FAFBF4"/><rect x="44" y="28" width="32" height="32" rx="6" transform="rotate(45 60 44)" fill="none" stroke="#C89E4C" stroke-width="3.5"/><circle cx="60" cy="44" r="10" fill="none" stroke="#6BA96B" stroke-width="3"/></svg>'),
  sceneMain: svgToDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 150">
      <rect width="280" height="150" fill="#D8E8E7"/>
      <path d="M0 90 Q70 54 140 82 T280 70 L280 150 L0 150 Z" fill="#B9D98A"/>
      <path d="M0 112 Q90 88 190 108 T280 100 L280 150 L0 150 Z" fill="#6BA96B"/>
      <rect x="34" y="102" width="212" height="10" fill="#8C6743"/>
      <circle cx="90" cy="86" r="24" fill="#FCECD9" stroke="#3B4E37" stroke-width="2"/>
      <path d="M66 80 C72 56 108 56 114 80 Z" fill="#EFE4C6"/>
      <rect x="136" y="88" width="24" height="14" rx="4" fill="#FFFFFF" stroke="#6BA96B" stroke-width="1.8"/>
    </svg>
  `),
  sceneMarket: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90"><rect width="140" height="90" fill="#FCECD9"/><rect x="12" y="28" width="116" height="50" rx="4" fill="#E8C97A"/><rect x="24" y="38" width="92" height="36" fill="#FFFFFF"/><circle cx="36" cy="24" r="14" fill="#F2B5BD" opacity="0.8"/><circle cx="104" cy="24" r="14" fill="#F2B5BD" opacity="0.8"/></svg>'),
  sceneBridge: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90"><rect width="140" height="90" fill="#D8E8E7"/><rect x="0" y="60" width="140" height="30" fill="#9BC3C9"/><path d="M18 62 Q70 26 122 62" fill="none" stroke="#8D887E" stroke-width="8"/></svg>'),
  sceneSunset: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90"><rect width="140" height="90" fill="#F6D59B"/><circle cx="106" cy="26" r="16" fill="#FCECA5"/><path d="M0 58 Q70 34 140 58 L140 90 L0 90 Z" fill="#6BA96B"/></svg>'),
  merchStand: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><rect width="140" height="120" fill="#F4F6EE"/><ellipse cx="70" cy="100" rx="34" ry="8" fill="#B9D98A" stroke="#6BA96B" stroke-width="2"/><rect x="44" y="22" width="52" height="76" rx="18" fill="#FFFFFF" stroke="#C5D5BA" stroke-width="2"/><circle cx="70" cy="54" r="20" fill="#FCECD9"/><path d="M52 74 L88 74 L92 94 L48 94 Z" fill="#6BA96B"/></svg>'),
  merchKey: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><rect width="140" height="120" fill="#F4F6EE"/><circle cx="70" cy="24" r="10" fill="none" stroke="#C99E52" stroke-width="3"/><rect x="44" y="38" width="52" height="62" rx="16" fill="#FFFFFF" stroke="#6BA96B" stroke-width="2"/><circle cx="70" cy="68" r="18" fill="#FCECD9"/><circle cx="70" cy="52" r="7" fill="#B9D98A"/></svg>'),
  merchBadge: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><rect width="140" height="120" fill="#F4F6EE"/><circle cx="70" cy="60" r="44" fill="#B9D98A" stroke="#6BA96B" stroke-width="3"/><circle cx="70" cy="58" r="24" fill="#FCECD9"/><path d="M46 54 C52 34 88 34 94 54 Z" fill="#EFE4C6"/></svg>'),
  merchPillow: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><rect width="140" height="120" fill="#F4F6EE"/><rect x="26" y="20" width="88" height="80" rx="14" fill="#FFFFFF" stroke="#C5D5BA" stroke-width="2"/><circle cx="70" cy="60" r="22" fill="#FCECD9"/><path d="M50 82 L90 82 L94 96 L46 96 Z" fill="#6BA96B"/></svg>'),
  merchTote: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><rect width="140" height="120" fill="#F4F6EE"/><path d="M52 32 Q70 12 88 32" fill="none" stroke="#8F7347" stroke-width="3"/><rect x="36" y="32" width="68" height="68" rx="4" fill="#F8F4E9" stroke="#C5D5BA" stroke-width="2"/><circle cx="70" cy="66" r="18" fill="#6BA96B" opacity="0.85"/></svg>'),
  merchGift: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120"><rect width="140" height="120" fill="#F4F6EE"/><rect x="34" y="24" width="72" height="76" rx="4" fill="#E8DFC5" stroke="#8F7347" stroke-width="2"/><rect x="34" y="64" width="72" height="36" fill="#6BA96B"/><text x="70" y="48" text-anchor="middle" font-family="serif" font-size="13" font-weight="bold" fill="#2F422D">茶灵小芽</text></svg>'),
};

export const TEA_TEMPLATE_ASSET_ENTRIES: SampleAssetEntry[] = [
  { id: 'asset_tea_hero', name: '茶灵小芽_主视觉立绘.svg', category: 'master', isMasterLocked: true, dataUrl: TEA_SVG.heroBanner, width: 360, height: 200 },
  { id: 'asset_tea_portrait', name: '茶灵小芽_档案头像.svg', category: 'master', isMasterLocked: false, dataUrl: TEA_SVG.portrait, width: 160, height: 160 },
  { id: 'asset_tea_insp_1', name: '灵感_茶芽.svg', category: 'pattern', isMasterLocked: false, dataUrl: TEA_SVG.inspSprout, width: 120, height: 120 },
  { id: 'asset_tea_insp_2', name: '灵感_茶花.svg', category: 'pattern', isMasterLocked: false, dataUrl: TEA_SVG.inspFlower, width: 120, height: 120 },
  { id: 'asset_tea_insp_3', name: '灵感_茶篓.svg', category: 'reference', isMasterLocked: false, dataUrl: TEA_SVG.inspBasket, width: 120, height: 120 },
  { id: 'asset_tea_insp_4', name: '灵感_传统服饰.svg', category: 'pattern', isMasterLocked: false, dataUrl: TEA_SVG.inspGarment, width: 120, height: 120 },
  { id: 'asset_tea_insp_5', name: '灵感_茶山梯田.svg', category: 'reference', isMasterLocked: false, dataUrl: TEA_SVG.inspTerrace, width: 120, height: 120 },
  { id: 'asset_tea_insp_6', name: '灵感_云纹.svg', category: 'pattern', isMasterLocked: false, dataUrl: TEA_SVG.inspCloud, width: 120, height: 120 },
  { id: 'asset_tea_turn_f', name: '茶灵_正面三视图.svg', category: 'turnaround', isMasterLocked: false, dataUrl: TEA_SVG.turnFront, width: 160, height: 210 },
  { id: 'asset_tea_turn_s', name: '茶灵_侧面三视图.svg', category: 'turnaround', isMasterLocked: false, dataUrl: TEA_SVG.turnSide, width: 160, height: 210 },
  { id: 'asset_tea_turn_b', name: '茶灵_背面三视图.svg', category: 'turnaround', isMasterLocked: false, dataUrl: TEA_SVG.turnBack, width: 160, height: 210 },
  { id: 'asset_tea_exp_1', name: '表情_开心.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.expHappy, width: 120, height: 120 },
  { id: 'asset_tea_exp_2', name: '表情_惊喜.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.expSurprise, width: 120, height: 120 },
  { id: 'asset_tea_exp_3', name: '表情_好奇.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.expCurious, width: 120, height: 120 },
  { id: 'asset_tea_exp_4', name: '表情_思考.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.expThink, width: 120, height: 120 },
  { id: 'asset_tea_exp_5', name: '表情_生气.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.expAngry, width: 120, height: 120 },
  { id: 'asset_tea_exp_6', name: '表情_委屈.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.expShy, width: 120, height: 120 },
  { id: 'asset_tea_exp_7', name: '表情_满足.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.expContent, width: 120, height: 120 },
  { id: 'asset_tea_exp_8', name: '表情_困倦.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.expSleepy, width: 120, height: 120 },
  { id: 'asset_tea_act_1', name: '动作_采茶.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.actPick, width: 130, height: 170 },
  { id: 'asset_tea_act_2', name: '动作_制茶.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.actBrew, width: 130, height: 170 },
  { id: 'asset_tea_act_3', name: '动作_品茶.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.actTaste, width: 130, height: 170 },
  { id: 'asset_tea_act_4', name: '动作_旅行.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.actTravel, width: 130, height: 170 },
  { id: 'asset_tea_act_5', name: '动作_分享.svg', category: 'expression', isMasterLocked: false, dataUrl: TEA_SVG.actShare, width: 130, height: 170 },
  { id: 'asset_tea_pat_1', name: '纹样_茶叶纹.svg', category: 'pattern', isMasterLocked: false, dataUrl: TEA_SVG.patLeaf, width: 120, height: 90 },
  { id: 'asset_tea_pat_2', name: '纹样_茶花纹.svg', category: 'pattern', isMasterLocked: false, dataUrl: TEA_SVG.patFlower, width: 120, height: 90 },
  { id: 'asset_tea_pat_3', name: '纹样_云纹.svg', category: 'pattern', isMasterLocked: false, dataUrl: TEA_SVG.patCloud, width: 120, height: 90 },
  { id: 'asset_tea_pat_4', name: '纹样_梯田纹.svg', category: 'pattern', isMasterLocked: false, dataUrl: TEA_SVG.patTerrace, width: 120, height: 90 },
  { id: 'asset_tea_pat_5', name: '纹样_结饰纹.svg', category: 'pattern', isMasterLocked: false, dataUrl: TEA_SVG.patKnot, width: 120, height: 90 },
  { id: 'asset_tea_sc_main', name: '场景_茶山谷主场景.svg', category: 'reference', isMasterLocked: false, dataUrl: TEA_SVG.sceneMain, width: 280, height: 150 },
  { id: 'asset_tea_sc_1', name: '场景_茶肆街市.svg', category: 'reference', isMasterLocked: false, dataUrl: TEA_SVG.sceneMarket, width: 140, height: 90 },
  { id: 'asset_tea_sc_2', name: '场景_水乡小桥.svg', category: 'reference', isMasterLocked: false, dataUrl: TEA_SVG.sceneBridge, width: 140, height: 90 },
  { id: 'asset_tea_sc_3', name: '场景_夕照茶田.svg', category: 'reference', isMasterLocked: false, dataUrl: TEA_SVG.sceneSunset, width: 140, height: 90 },
  { id: 'asset_tea_m_1', name: '衍生_亚克力立牌.svg', category: 'merchandise', isMasterLocked: false, dataUrl: TEA_SVG.merchStand, width: 140, height: 120 },
  { id: 'asset_tea_m_2', name: '衍生_茶芽钥匙扣.svg', category: 'merchandise', isMasterLocked: false, dataUrl: TEA_SVG.merchKey, width: 140, height: 120 },
  { id: 'asset_tea_m_3', name: '衍生_圆形徽章.svg', category: 'merchandise', isMasterLocked: false, dataUrl: TEA_SVG.merchBadge, width: 140, height: 120 },
  { id: 'asset_tea_m_4', name: '衍生_国风抱枕.svg', category: 'merchandise', isMasterLocked: false, dataUrl: TEA_SVG.merchPillow, width: 140, height: 120 },
  { id: 'asset_tea_m_5', name: '衍生_帆布袋.svg', category: 'merchandise', isMasterLocked: false, dataUrl: TEA_SVG.merchTote, width: 140, height: 120 },
  { id: 'asset_tea_m_6', name: '衍生_茶叶礼盒.svg', category: 'merchandise', isMasterLocked: false, dataUrl: TEA_SVG.merchGift, width: 140, height: 120 },
];

export function buildTeaTemplateAssetsForProject(projectId: string): Asset[] {
  const now = Date.now();
  return TEA_TEMPLATE_ASSET_ENTRIES.map((entry, idx) => ({
    id: `${projectId}__${entry.id}`,
    projectId,
    name: entry.name,
    category: entry.category,
    isMasterLocked: entry.isMasterLocked,
    mimeType: 'image/svg+xml',
    width: entry.width,
    height: entry.height,
    dataUrl: entry.dataUrl,
    createdAt: now - (TEA_TEMPLATE_ASSET_ENTRIES.length - idx) * 500,
  }));
}

export function modulesUseTeaTemplateAssets(
  modules: Array<{ slots: Array<{ type: string; assetId?: string }> }>,
): boolean {
  return modules.some((m) =>
    m.slots.some(
      (s) =>
        s.type === 'image' &&
        Boolean(s.assetId && s.assetId.startsWith('asset_tea_')),
    ),
  );
}

export function scopeTeaAssetId(projectId: string, rawAssetId: string): string {
  return rawAssetId.startsWith('asset_tea_')
    ? `${projectId}__${rawAssetId}`
    : rawAssetId;
}
