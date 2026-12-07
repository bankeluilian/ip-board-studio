import { describe, expect, it } from 'vitest';
import {
  checkProjectFonts,
  collectBoardFontUsages,
  collectFontUsages,
  toLoadRequests,
} from '@/engine/fontCheck';
import { createEmptyProject } from '@/modules/presets/samples';
import { BUILTIN_THEMES } from '@/modules/presets/templates';
import type { ModuleInstance } from '@/schemas/module';
import type { Project, Theme } from '@/schemas/project';
import {
  FONT_REGISTRY,
  getFontDefinition,
  getFontStack,
  isBuiltinFont,
  isGenericFamily,
} from '@/services/fonts';

/**
 * jsdom stubs `measureText` with a constant width and has no `document.fonts`,
 * so system fonts read as unavailable and bundled fonts read as not loaded.
 * That is deterministic enough to assert the report shape.
 */

function themeWith(overrides: Partial<Theme>): Theme {
  return { ...BUILTIN_THEMES[0], ...overrides };
}

function makeProject(theme: Partial<Theme>): Project {
  const project = createEmptyProject('字体测试');
  project.theme = themeWith(theme);
  return project;
}

describe('Font registry & stack resolution', () => {
  it('ships bundled fonts with lazy CSS loaders and no loader for system fonts', () => {
    const builtins = FONT_REGISTRY.filter((f) => f.kind === 'builtin');
    const systems = FONT_REGISTRY.filter((f) => f.kind === 'system');

    expect(builtins.length).toBeGreaterThanOrEqual(5);
    for (const def of builtins) {
      expect(typeof def.loadCss).toBe('function');
      expect(def.weights.length).toBeGreaterThan(0);
    }
    for (const def of systems) {
      expect(def.loadCss).toBeUndefined();
    }
  });

  it('falls an unavailable system font back to a bundled family', () => {
    const stack = getFontStack('PingFang SC');
    expect(stack).toContain('PingFang SC');
    expect(stack).toContain('Noto Sans SC');
    expect(stack.endsWith('sans-serif')).toBe(true);
  });

  it('keeps unknown families but still appends a bundled CJK fallback', () => {
    const stack = getFontStack('Some Local Font');
    expect(stack).toContain('"Some Local Font"');
    expect(stack).toContain('Noto Sans SC');
  });

  it('resolves serif and mono families to the matching generic', () => {
    expect(getFontStack('Georgia').endsWith('serif')).toBe(true);
    expect(getFontStack('JetBrains Mono').endsWith('monospace')).toBe(true);
  });

  it('recognises generic families and built-in fonts', () => {
    expect(isGenericFamily('monospace')).toBe(true);
    expect(isGenericFamily('Inter')).toBe(false);
    expect(isBuiltinFont('Noto Sans SC')).toBe(true);
    expect(isBuiltinFont('PingFang SC')).toBe(false);
    expect(getFontDefinition('不存在')).toBeUndefined();
  });
});

describe('Font usage collection', () => {
  it('collects theme, module and slot usages with their real text', () => {
    const project = makeProject({ titleFont: 'Noto Sans SC', bodyFont: 'Inter' });
    const board = project.boards[0];
    board.showBoardHeader = true;
    board.headerTitle = 'IP 形象规范';
    board.headerSubtitle = 'MODULAR SPEC 01';

    const usages = collectFontUsages(project, board);
    const sources = new Set(usages.map((u) => u.source));

    expect(sources.has('theme-title')).toBe(true);
    expect(sources.has('theme-body')).toBe(true);
    expect(sources.has('module-title')).toBe(true);
    expect(sources.has('slot-text')).toBe(true);

    const title = usages.find((u) => u.source === 'theme-title');
    expect(title?.family).toBe('Noto Sans SC');
    expect(title?.weight).toBe('700');
    expect(title?.text).toBe('IP 形象规范');

    const body = usages.find((u) => u.source === 'theme-body');
    expect(body?.family).toBe('Inter');
  });

  it('skips the header when the board hides it and skips hidden modules', () => {
    const project = makeProject({});
    const board = project.boards[0];
    board.showBoardHeader = false;
    for (const mod of board.modules) mod.visible = false;

    expect(collectFontUsages(project, board)).toHaveLength(0);
  });

  it('ignores empty text so blank slots never trigger a font load', () => {
    const project = makeProject({});
    const board = project.boards[0];
    board.showBoardHeader = false;

    for (const mod of board.modules) {
      mod.slots = mod.slots.map((slot) =>
        slot.type === 'text' ? { ...slot, text: '' } : slot,
      );
    }

    const usages = collectFontUsages(project, board);
    expect(usages.every((u) => u.text.length > 0)).toBe(true);
  });

  it('collects across every board when no board is given', () => {
    const project = makeProject({});
    const single = collectFontUsages(project, project.boards[0]);
    const all = collectFontUsages(project);
    expect(all.length).toBeGreaterThanOrEqual(single.length);
  });

  it('maps usages to load requests carrying text and weight', () => {
    const project = makeProject({});
    const requests = toLoadRequests(collectFontUsages(project, project.boards[0]));
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.every((r) => r.family && r.text)).toBe(true);
  });

  it('collects from a board and theme without a project wrapper', () => {
    const project = makeProject({ titleFont: 'Noto Serif SC' });
    const usages = collectBoardFontUsages(project.boards[0], project.theme);
    expect(usages.some((u) => u.family === 'Noto Serif SC')).toBe(true);
  });
});

describe('Font readiness report', () => {
  it('flags a system font that is not installed on this machine', async () => {
    const project = makeProject({ titleFont: 'PingFang SC', bodyFont: 'PingFang SC' });
    const report = await checkProjectFonts(project, project.boards[0]);

    const issue = report.issues.find(
      (i) => i.kind === 'family-unavailable' && i.family === 'PingFang SC',
    );
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe('warning');
    // The whole point: the report names the bundled font that will be used.
    expect(issue?.resolvedFamily).toBe('Noto Sans SC');
  });

  it('warns about portability even when a system font is installed', async () => {
    // jsdom stubs measureText with a constant width, so every non-generic
    // family reads as unavailable; either way a system font must be flagged.
    const project = makeProject({ titleFont: 'Georgia', bodyFont: 'Georgia' });
    const report = await checkProjectFonts(project, project.boards[0]);

    const issue = report.issues.find((i) => i.family === 'Georgia');
    expect(issue).toBeDefined();
    expect(['family-unavailable', 'portability']).toContain(issue?.kind);
    expect(issue?.severity).toBe('warning');
  });

  it('reports a bundled font that was never loaded as not usable', async () => {
    const project = makeProject({ titleFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC' });
    const report = await checkProjectFonts(project, project.boards[0]);

    // No CSS has been injected in this test, so the family cannot render.
    const issue = report.issues.find(
      (i) => i.kind === 'not-loaded' && i.family === 'Noto Sans SC',
    );
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe('error');
    expect(report.ok).toBe(false);
  });

  it('flags glyphs the chosen bundled font does not contain', async () => {
    const project = makeProject({ titleFont: 'Ma Shan Zheng', bodyFont: 'Ma Shan Zheng' });
    const board = project.boards[0];
    board.showBoardHeader = true;
    // 丟 並 亂 are in Noto Sans SC but absent from Ma Shan Zheng.
    board.headerTitle = '丟並亂';

    const report = await checkProjectFonts(project, board);
    const issue = report.issues.find(
      (i) => i.kind === 'missing-glyph' && i.family === 'Ma Shan Zheng',
    );

    expect(issue).toBeDefined();
    expect(issue?.missingChars).toEqual(expect.arrayContaining(['丟', '並', '亂']));
  });

  it('reports a Latin-only font as missing every CJK glyph', async () => {
    const project = makeProject({ titleFont: 'Inter', bodyFont: 'Inter' });
    const board = project.boards[0];
    board.showBoardHeader = true;
    board.headerTitle = '形象规范';

    const report = await checkProjectFonts(project, board);
    const issue = report.issues.find(
      (i) => i.kind === 'missing-glyph' && i.family === 'Inter',
    );

    expect(issue).toBeDefined();
    expect(issue?.missingChars?.length).toBeGreaterThan(0);
    // Noto Sans SC covers them, so the text degrades instead of breaking.
    expect(issue?.severity).toBe('warning');
    expect(issue?.resolvedFamily).toBe('Noto Sans SC');
  });

  it('warns when a requested weight is not shipped', async () => {
    const project = makeProject({ titleFont: 'Noto Sans SC', bodyFont: 'Noto Sans SC' });
    const board = project.boards[0];
    board.showBoardHeader = false;

    const mod: ModuleInstance = board.modules[0];
    mod.slots = [
      {
        id: 't1',
        type: 'text',
        label: '正文',
        text: 'ABC',
        fontFamily: 'Noto Sans SC',
        fontSizePt: 10,
        fontWeight: '600',
        color: '#222222',
        lineHeight: 1.45,
        letterSpacing: 0,
        align: 'left',
      },
    ];

    const report = await checkProjectFonts(project, board);
    const issue = report.issues.find((i) => i.kind === 'weight-not-shipped');
    expect(issue).toBeDefined();
    expect(issue?.detail).toContain('600');
  });

  it('treats an unknown family as a warning, never a hard block', async () => {
    const project = makeProject({ titleFont: 'No Such Font', bodyFont: 'No Such Font' });
    const report = await checkProjectFonts(project, project.boards[0]);

    const issue = report.issues.find((i) => i.family === 'No Such Font');
    expect(issue?.kind).toBe('family-unavailable');
    expect(issue?.severity).toBe('warning');
  });

  it('lists the families in use and sorts errors before warnings', async () => {
    const project = makeProject({ titleFont: 'Ma Shan Zheng', bodyFont: 'PingFang SC' });
    const board = project.boards[0];
    board.showBoardHeader = true;
    board.headerTitle = '丟並亂';

    const report = await checkProjectFonts(project, board);
    expect(report.families).toContain('Ma Shan Zheng');
    expect(report.families).toContain('PingFang SC');

    const firstWarning = report.issues.findIndex((i) => i.severity === 'warning');
    const lastError = report.issues.map((i) => i.severity).lastIndexOf('error');
    if (firstWarning !== -1 && lastError !== -1) {
      expect(lastError).toBeLessThan(firstWarning);
    }
  });
});
