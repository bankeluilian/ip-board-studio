/**
 * Font registry, on-demand loader and glyph coverage lookup.
 *
 * Built-in fonts are bundled through `@fontsource/*` and loaded lazily so the
 * first paint never pays for them. System fonts stay selectable, but every
 * system family resolves to a stack that falls back to a bundled font instead
 * of the browser default — that is what keeps a board exported on Windows
 * looking like the same board previewed on macOS.
 */

export type FontGroup =
  | 'cjk-sans'
  | 'cjk-serif'
  | 'cjk-display'
  | 'latin-sans'
  | 'latin-serif'
  | 'latin-mono'
  | 'system';

export type FontKind = 'builtin' | 'system';

export interface FontDefinition {
  /** Value persisted in `theme.titleFont` / `slot.fontFamily` / `style.titleFontFamily`. */
  family: string;
  label: string;
  group: FontGroup;
  kind: FontKind;
  /** Weights actually shipped for built-in fonts. */
  weights: string[];
  /** Sample text used by the picker preview and by `document.fonts.load`. */
  preview: string;
  /** Families appended after the primary one when building a CSS font stack. */
  fallback: string[];
  /** Lazily injects the `@font-face` rules. Undefined for system fonts. */
  loadCss?: () => Promise<unknown>;
}

const CJK_FALLBACK = ['"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"'];
const CJK_SERIF_FALLBACK = ['"Noto Serif SC"', '"Songti SC"', 'SimSun'];

export const FONT_GROUP_LABELS: Record<FontGroup, string> = {
  'cjk-sans': '中文 · 黑体',
  'cjk-serif': '中文 · 宋体',
  'cjk-display': '中文 · 展示体',
  'latin-sans': '西文 · 无衬线',
  'latin-serif': '西文 · 衬线',
  'latin-mono': '西文 · 等宽',
  system: '系统字体',
};

export const FONT_REGISTRY: FontDefinition[] = [
  {
    family: 'Noto Sans SC',
    label: '思源黑体 Noto Sans SC',
    group: 'cjk-sans',
    kind: 'builtin',
    weights: ['400', '500', '700'],
    preview: 'IP 形象规范 Aa',
    fallback: CJK_FALLBACK.slice(1),
    loadCss: () => import('@/styles/fonts/noto-sans-sc.css'),
  },
  {
    family: 'Noto Serif SC',
    label: '思源宋体 Noto Serif SC',
    group: 'cjk-serif',
    kind: 'builtin',
    weights: ['400', '700'],
    preview: 'IP 形象规范 Aa',
    fallback: CJK_SERIF_FALLBACK.slice(1),
    loadCss: () => import('@/styles/fonts/noto-serif-sc.css'),
  },
  {
    family: 'ZCOOL XiaoWei',
    label: '站酷小薇体 ZCOOL XiaoWei',
    group: 'cjk-display',
    kind: 'builtin',
    weights: ['400'],
    preview: 'IP 形象规范 Aa',
    fallback: CJK_FALLBACK,
    loadCss: () => import('@/styles/fonts/zcool-xiaowei.css'),
  },
  {
    family: 'Ma Shan Zheng',
    label: '马善政毛笔楷书 Ma Shan Zheng',
    group: 'cjk-display',
    kind: 'builtin',
    weights: ['400'],
    preview: 'IP 形象规范 Aa',
    fallback: CJK_FALLBACK,
    loadCss: () => import('@/styles/fonts/ma-shan-zheng.css'),
  },
  {
    family: 'Inter',
    label: 'Inter',
    group: 'latin-sans',
    kind: 'builtin',
    weights: ['400', '500', '700'],
    preview: 'IP Board Aa 123',
    fallback: CJK_FALLBACK,
    loadCss: () => import('@/styles/fonts/inter.css'),
  },
  {
    family: 'Source Serif 4',
    label: 'Source Serif 4',
    group: 'latin-serif',
    kind: 'builtin',
    weights: ['400', '700'],
    preview: 'IP Board Aa 123',
    fallback: CJK_SERIF_FALLBACK,
    loadCss: () => import('@/styles/fonts/source-serif-4.css'),
  },
  {
    family: 'JetBrains Mono',
    label: 'JetBrains Mono',
    group: 'latin-mono',
    kind: 'builtin',
    weights: ['400', '700'],
    preview: 'IP Board Aa 123',
    fallback: CJK_FALLBACK,
    loadCss: () => import('@/styles/fonts/jetbrains-mono.css'),
  },
  {
    family: 'PingFang SC',
    label: '苹方 PingFang SC',
    group: 'system',
    kind: 'system',
    weights: ['400', '500', '600'],
    preview: 'IP 形象规范 Aa',
    fallback: ['"Noto Sans SC"', '"Microsoft YaHei"'],
  },
  {
    family: 'Microsoft YaHei',
    label: '微软雅黑 Microsoft YaHei',
    group: 'system',
    kind: 'system',
    weights: ['400', '700'],
    preview: 'IP 形象规范 Aa',
    fallback: ['"Noto Sans SC"', '"PingFang SC"'],
  },
  {
    family: 'Georgia',
    label: 'Georgia',
    group: 'system',
    kind: 'system',
    weights: ['400', '700'],
    preview: 'IP Board Aa 123',
    fallback: ['"Source Serif 4"', '"Noto Serif SC"'],
  },
  {
    family: 'monospace',
    label: '系统等宽字体',
    group: 'system',
    kind: 'system',
    weights: ['400', '700'],
    preview: 'IP Board Aa 123',
    fallback: ['"JetBrains Mono"', ...CJK_FALLBACK],
  },
];

/** Generic CSS families that always resolve to something. */
const GENERIC_FAMILIES = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
]);

const registryByFamily = new Map(FONT_REGISTRY.map((f) => [f.family, f]));

export function getFontDefinition(family: string): FontDefinition | undefined {
  return registryByFamily.get(family);
}

export function isBuiltinFont(family: string): boolean {
  return registryByFamily.get(family)?.kind === 'builtin';
}

export function isGenericFamily(family: string): boolean {
  return GENERIC_FAMILIES.has(family.trim().toLowerCase());
}

function quote(family: string): string {
  return /^[a-z-]+$/i.test(family) ? family : `"${family.replace(/"/g, '')}"`;
}

/**
 * Build the CSS font stack for a stored family value.
 *
 * Unknown families are kept first (a board may reference a font installed on
 * the author's machine) and always fall back to a bundled CJK font rather than
 * the browser default.
 */
export function getFontStack(family: string): string {
  const def = registryByFamily.get(family);
  if (!def) {
    return [quote(family), ...CJK_FALLBACK, 'sans-serif'].join(', ');
  }
  const generic = def.group === 'latin-serif' || def.group === 'cjk-serif' ? 'serif' : def.group === 'latin-mono' ? 'monospace' : 'sans-serif';
  return [quote(def.family), ...def.fallback, generic].join(', ');
}

/* ------------------------------------------------------------------ */
/* Availability & loading                                              */
/* ------------------------------------------------------------------ */

const systemAvailabilityCache = new Map<string, boolean>();

/**
 * Detect whether a system font is really installed by comparing measured text
 * width against the generic fallbacks. Canvas measurement is the only reliable
 * probe available to a page — `document.fonts.check()` reports false negatives
 * for local fonts.
 */
export function isSystemFontAvailable(family: string): boolean {
  if (typeof document === 'undefined') return true;
  if (isGenericFamily(family)) return true;

  const cached = systemAvailabilityCache.get(family);
  if (cached !== undefined) return cached;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return true;

  const sample = 'mmmmmmmmmmlliIP形象规范0123';
  const bases = ['monospace', 'sans-serif', 'serif'];
  let available = false;

  for (const base of bases) {
    ctx.font = `72px ${base}`;
    const baseWidth = ctx.measureText(sample).width;
    ctx.font = `72px "${family}", ${base}`;
    const width = ctx.measureText(sample).width;
    if (Math.abs(width - baseWidth) > 0.1) {
      available = true;
      break;
    }
  }

  systemAvailabilityCache.set(family, available);
  return available;
}

/** Whether the bundled `@font-face` rules for a family have been injected. */
export function isFontCssLoaded(family: string): boolean {
  return cssLoadPromises.has(family);
}

/**
 * Whether the family can actually render right now, without loading anything.
 *
 * `document.fonts.check()` answers "true" for a family that was never declared
 * at all, so a bundled font only counts once its CSS is in the document.
 */
export function isFontUsableNow(family: string): boolean {
  if (isBuiltinFont(family)) {
    if (!isFontCssLoaded(family)) return false;
    if (typeof document === 'undefined' || !document.fonts) return false;
    return document.fonts.check(`16px "${family}"`);
  }
  return isSystemFontAvailable(family);
}

const cssLoadPromises = new Map<string, Promise<void>>();

function loadFontCss(def: FontDefinition): Promise<void> {
  if (!def.loadCss) return Promise.resolve();
  const existing = cssLoadPromises.get(def.family);
  if (existing) return existing;

  const promise = def
    .loadCss()
    .then(() => undefined)
    .catch((error: unknown) => {
      cssLoadPromises.delete(def.family);
      throw error;
    });
  cssLoadPromises.set(def.family, promise);
  return promise;
}

export interface FontLoadRequest {
  family: string;
  /** Text that must be renderable — needed because CJK faces ship as subsets. */
  text?: string;
  weight?: string;
}

/**
 * Make a font renderable, loading bundled CSS on demand and waiting for the
 * matching faces. Resolves `true` when the family is usable afterwards.
 */
export async function loadFont(request: FontLoadRequest): Promise<boolean> {
  const { family, text, weight = '400' } = request;
  const def = registryByFamily.get(family);

  if (!def || def.kind === 'system') {
    return isSystemFontAvailable(family);
  }

  try {
    await loadFontCss(def);
  } catch {
    return false;
  }

  if (typeof document === 'undefined' || !document.fonts) return false;

  const sample = text && text.length > 0 ? text : def.preview;
  const wanted = def.weights.includes(weight) ? weight : def.weights[0];
  const specs = Array.from(
    new Set([wanted, ...def.weights.filter((w) => w === '400' || w === wanted)]),
  );

  try {
    await Promise.all(
      specs.map((w) => document.fonts.load(`${w} 16px "${def.family}"`, sample)),
    );
    await document.fonts.ready;
  } catch {
    return false;
  }

  return document.fonts.check(`${wanted} 16px "${def.family}"`, sample);
}

/**
 * Load every requested font, de-duplicated by family + weight.
 * Never rejects — unavailable fonts resolve to `false`.
 */
export async function ensureFontsLoaded(
  requests: FontLoadRequest[],
): Promise<Map<string, boolean>> {
  const result = new Map<string, boolean>();
  const byKey = new Map<string, FontLoadRequest>();

  for (const req of requests) {
    if (!req.family) continue;
    const key = `${req.family}::${req.weight ?? '400'}`;
    const prev = byKey.get(key);
    // Keep the longest sample text so all needed subsets get fetched.
    if (!prev || (req.text?.length ?? 0) > (prev.text?.length ?? 0)) {
      byKey.set(key, req);
    }
  }

  await Promise.all(
    Array.from(byKey.values()).map(async (req) => {
      const ok = await loadFont(req);
      const key = `${req.family}::${req.weight ?? '400'}`;
      result.set(key, ok && (result.get(key) ?? true));
    }),
  );

  return result;
}

/* ------------------------------------------------------------------ */
/* Glyph coverage                                                      */
/* ------------------------------------------------------------------ */

let coveragePromise: Promise<Record<string, number[][]>> | null = null;
const coverageIndexCache = new Map<string, Set<number>>();

async function getCoverage(): Promise<Record<string, number[][]>> {
  if (!coveragePromise) {
    coveragePromise = import('./fontCoverage.generated').then((m) => m.FONT_COVERAGE);
  }
  return coveragePromise;
}

async function getCoverageSet(family: string): Promise<Set<number> | undefined> {
  const cached = coverageIndexCache.get(family);
  if (cached) return cached;

  const coverage = await getCoverage();
  const ranges = coverage[family];
  if (!ranges) return undefined;

  const set = new Set<number>();
  for (const [start, end] of ranges) {
    for (let cp = start; cp <= end; cp++) set.add(cp);
  }
  coverageIndexCache.set(family, set);
  return set;
}

/**
 * Characters in `text` that the bundled font cannot render.
 * Returns an empty array for system fonts — their coverage is unknowable.
 */
export async function getMissingGlyphs(family: string, text: string): Promise<string[]> {
  const set = await getCoverageSet(family);
  if (!set) return [];

  const missing = new Set<string>();
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined || cp < 0x20) continue;
    if (!set.has(cp)) missing.add(ch);
  }
  return Array.from(missing);
}

/** Whether coverage data exists for a family (bundled fonts only). */
export async function hasCoverageData(family: string): Promise<boolean> {
  const coverage = await getCoverage();
  return family in coverage;
}
