import type { Board } from '@/schemas/board';
import type { ModuleInstance, TextSlot } from '@/schemas/module';
import type { Project, Theme } from '@/schemas/project';
import {
  ensureFontsLoaded,
  getFontDefinition,
  getMissingGlyphs,
  hasCoverageData,
  isBuiltinFont,
  isFontUsableNow,
  isGenericFamily,
  isSystemFontAvailable,
  type FontLoadRequest,
} from '@/services/fonts';

/**
 * Pre-export font validation.
 *
 * Canvas text is rasterised with whatever font the browser has at that moment,
 * so a board can silently export with a fallback face, a synthesised weight or
 * tofu boxes for glyphs the chosen font never shipped. This module collects
 * every font usage on a board and reports what will actually happen.
 */

export type FontUsageSource =
  | 'theme-title'
  | 'theme-body'
  | 'module-title'
  | 'module-label'
  | 'slot-text';

export interface FontUsage {
  family: string;
  weight: string;
  text: string;
  source: FontUsageSource;
  boardId: string;
  boardTitle: string;
  moduleId?: string;
  moduleName?: string;
  slotId?: string;
  slotLabel?: string;
}

export type FontIssueKind =
  | 'family-unavailable'
  | 'portability'
  | 'not-loaded'
  | 'missing-glyph'
  | 'weight-not-shipped';

export type FontIssueSeverity = 'error' | 'warning';

export interface FontIssue {
  kind: FontIssueKind;
  severity: FontIssueSeverity;
  family: string;
  /** Family that will really be used when the requested one is unavailable. */
  resolvedFamily?: string;
  title: string;
  detail: string;
  missingChars?: string[];
  /** Affected usages, capped to keep the report readable. */
  usages: FontUsage[];
}

export interface FontCheckReport {
  /** True when nothing blocks a faithful export. */
  ok: boolean;
  errorCount: number;
  warningCount: number;
  usages: FontUsage[];
  families: string[];
  issues: FontIssue[];
}

const MAX_USAGES_PER_ISSUE = 6;
const MAX_LISTED_CHARS = 12;

function pushUsage(target: FontUsage[], usage: FontUsage): void {
  if (!usage.family) return;
  if (!usage.text) return;
  target.push(usage);
}

function collectModuleUsages(board: Board, mod: ModuleInstance, target: FontUsage[]): void {
  const base = {
    boardId: board.id,
    boardTitle: board.title,
    moduleId: mod.id,
    moduleName: mod.name,
  };

  // Module title + swatch/label text all use the module title family.
  pushUsage(target, {
    ...base,
    family: mod.style.titleFontFamily,
    weight: '700',
    text: mod.name,
    source: 'module-title',
  });

  const labelTexts: string[] = [];
  for (const slot of mod.slots) {
    if (slot.type === 'image') {
      labelTexts.push(slot.caption || slot.label);
    } else if (slot.type === 'swatch') {
      labelTexts.push(slot.name, slot.cmyk ?? '', slot.usage ?? '');
    }
  }
  const joinedLabels = labelTexts.filter(Boolean).join('');
  if (joinedLabels) {
    pushUsage(target, {
      ...base,
      family: mod.style.titleFontFamily,
      weight: '400',
      text: joinedLabels,
      source: 'module-label',
    });
  }

  for (const slot of mod.slots) {
    if (slot.type !== 'text') continue;
    const textSlot = slot as TextSlot;
    pushUsage(target, {
      ...base,
      family: textSlot.fontFamily,
      weight: textSlot.fontWeight,
      text: textSlot.text,
      source: 'slot-text',
      slotId: textSlot.id,
      slotLabel: textSlot.label,
    });
  }
}

/** Every font usage on one board, given the theme that renders its header. */
export function collectBoardFontUsages(board: Board, theme: Theme): FontUsage[] {
  const usages: FontUsage[] = [];

  if (board.showBoardHeader) {
    pushUsage(usages, {
      family: theme.titleFont,
      weight: '700',
      text: board.headerTitle,
      source: 'theme-title',
      boardId: board.id,
      boardTitle: board.title,
    });
    pushUsage(usages, {
      family: theme.bodyFont,
      weight: '400',
      text: board.headerSubtitle,
      source: 'theme-body',
      boardId: board.id,
      boardTitle: board.title,
    });
  }

  for (const mod of board.modules) {
    if (!mod.visible) continue;
    collectModuleUsages(board, mod, usages);
  }

  return usages;
}

/** Every font usage on one board (or all boards when `board` is omitted). */
export function collectFontUsages(project: Project, board?: Board): FontUsage[] {
  const boards = board ? [board] : project.boards;
  return boards.flatMap((b) => collectBoardFontUsages(b, project.theme));
}

export function toLoadRequests(usages: FontUsage[]): FontLoadRequest[] {
  return usages.map((u) => ({ family: u.family, weight: u.weight, text: u.text }));
}

function groupByFamily(usages: FontUsage[]): Map<string, FontUsage[]> {
  const map = new Map<string, FontUsage[]>();
  for (const usage of usages) {
    const list = map.get(usage.family);
    if (list) list.push(usage);
    else map.set(usage.family, [usage]);
  }
  return map;
}

function joinText(usages: FontUsage[]): string {
  return usages.map((u) => u.text).join('');
}

/** First fallback family that can actually render on this machine. */
function resolveFallback(family: string): string | undefined {
  const def = getFontDefinition(family);
  if (!def) return undefined;
  for (const candidate of def.fallback) {
    const clean = candidate.replace(/"/g, '');
    if (isBuiltinFont(clean) || isSystemFontAvailable(clean)) return clean;
  }
  return undefined;
}

function formatChars(chars: string[]): string {
  const shown = chars.slice(0, MAX_LISTED_CHARS).join(' ');
  return chars.length > MAX_LISTED_CHARS ? `${shown} …（共 ${chars.length} 个）` : shown;
}

async function checkFamily(family: string, usages: FontUsage[]): Promise<FontIssue[]> {
  const issues: FontIssue[] = [];
  const capped = usages.slice(0, MAX_USAGES_PER_ISSUE);
  const def = getFontDefinition(family);
  const allText = joinText(usages);

  if (!def) {
    const resolved = resolveFallback(family);
    issues.push({
      kind: 'family-unavailable',
      severity: 'warning',
      family,
      resolvedFamily: resolved,
      title: `字体「${family}」不在内置清单中`,
      detail: resolved
        ? `本机未登记该字体，导出将回退到「${resolved}」。建议改用内置字体以保证跨设备一致。`
        : '本机未登记该字体，导出将回退到浏览器默认字体，排版可能与画布不一致。',
      usages: capped,
    });
    return issues;
  }

  if (def.kind === 'system' && !isSystemFontAvailable(family)) {
    const resolved = resolveFallback(family);
    issues.push({
      kind: 'family-unavailable',
      severity: 'warning',
      family,
      resolvedFamily: resolved,
      title: `系统字体「${def.label}」在本机不可用`,
      detail: resolved
        ? `当前设备没有安装该字体，导出将回退到内置的「${resolved}」。若要跨设备一致，建议直接选用内置字体。`
        : '当前设备没有安装该字体，导出将回退到浏览器默认字体，排版可能与画布不一致。',
      usages: capped,
    });
  } else if (def.kind === 'system') {
    // Installed here, but the file travels with the machine, not the project.
    issues.push({
      kind: 'portability',
      severity: 'warning',
      family,
      resolvedFamily: resolveFallback(family),
      title: `「${def.label}」是系统字体，导出依赖本机安装`,
      detail:
        '本机可以正常渲染，但换一台设备（尤其是 Windows 与 macOS 之间）该字体可能不存在，导出结果会回退到其他字体。交付前建议改用内置字体。',
      usages: capped,
    });
  } else if (def.kind === 'builtin' && !isFontUsableNow(family)) {
    issues.push({
      kind: 'not-loaded',
      severity: 'error',
      family,
      title: `内置字体「${def.label}」尚未加载完成`,
      detail: '导出前需要先加载该字体，否则画布与导出都会使用回退字体。可点击「加载字体」修复。',
      usages: capped,
    });
  }

  if (isGenericFamily(family)) {
    issues.push({
      kind: 'family-unavailable',
      severity: 'warning',
      family,
      resolvedFamily: def.fallback[0]?.replace(/"/g, ''),
      title: `「${def.label}」是通用字体族，各系统解析结果不同`,
      detail: '不同操作系统会把通用族映射到不同字体，导出结果无法跨设备复现。建议改用内置等宽字体。',
      usages: capped,
    });
  }

  // Weight coverage — a missing weight is synthesised or snapped by the browser.
  const usedWeights = Array.from(new Set(usages.map((u) => u.weight)));
  const missingWeights = usedWeights.filter((w) => !def.weights.includes(w));
  if (def.kind === 'builtin' && missingWeights.length > 0) {
    issues.push({
      kind: 'weight-not-shipped',
      severity: 'warning',
      family,
      title: `「${def.label}」缺少字重 ${missingWeights.join(' / ')}`,
      detail: `缺少字重 ${missingWeights.join(' / ')}，该字体仅内置 ${def.weights.join(' / ')}，浏览器会就近取用或合成粗体，字形可能与预期略有差异。`,
      usages: capped,
    });
  }

  // Glyph coverage — only knowable for bundled fonts.
  if (await hasCoverageData(family)) {
    const missing = await getMissingGlyphs(family, allText);
    if (missing.length > 0) {
      const resolved = resolveFallback(family);
      const coveredByFallback =
        resolved && (await hasCoverageData(resolved))
          ? (await getMissingGlyphs(resolved, missing.join(''))).length === 0
          : false;

      issues.push({
        kind: 'missing-glyph',
        severity: coveredByFallback ? 'warning' : 'error',
        family,
        resolvedFamily: coveredByFallback ? resolved : undefined,
        missingChars: missing,
        title: `「${def.label}」缺少 ${missing.length} 个字符`,
        detail: coveredByFallback
          ? `缺字：${formatChars(missing)}。导出时这些字符会回退到「${resolved}」，同一行内可能出现字体混排。`
          : `缺字：${formatChars(missing)}。回退字体同样不包含这些字符，导出可能出现方块（豆腐块），建议更换字体或修改文案。`,
        usages: capped,
      });
    }
  }

  return issues;
}

/**
 * Validate fonts without loading anything. Use `ensureProjectFonts` to load
 * first, then re-check.
 */
export async function checkProjectFonts(
  project: Project,
  board?: Board,
): Promise<FontCheckReport> {
  const usages = collectFontUsages(project, board);
  const grouped = groupByFamily(usages);
  const issues: FontIssue[] = [];

  for (const [family, familyUsages] of grouped) {
    issues.push(...(await checkFamily(family, familyUsages)));
  }

  issues.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'error' ? -1 : 1;
    return a.family.localeCompare(b.family);
  });

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  return {
    ok: errorCount === 0,
    errorCount,
    warningCount,
    usages,
    families: Array.from(grouped.keys()).sort(),
    issues,
  };
}

/** Load every font a board needs, then report what is still wrong. */
export async function ensureProjectFonts(
  project: Project,
  board?: Board,
): Promise<FontCheckReport> {
  const usages = collectFontUsages(project, board);
  await ensureFontsLoaded(toLoadRequests(usages));
  return checkProjectFonts(project, board);
}

/**
 * Best-effort font loading for a single board, used by the export pipeline.
 * Callers that need to surface problems should use `ensureProjectFonts`.
 */
export async function ensureBoardFonts(board: Board, theme: Theme): Promise<void> {
  await ensureFontsLoaded(toLoadRequests(collectBoardFontUsages(board, theme)));
}
