import { describe, expect, it } from 'vitest';
import { buildBoardPrompt } from '@/engine/promptBuilder';
import { createEmptyProject } from '@/modules/presets/samples';

describe('Module titles in the board prompt', () => {
  it('starts the content at the top padding when the module title bar is hidden', () => {
    const project = createEmptyProject();
    const [board] = project.boards;
    const [hero] = board.modules;
    board.modules = [hero];
    const shown = buildBoardPrompt(project, board);

    hero.showHeader = false;
    const hidden = buildBoardPrompt(project, board);

    expect(hidden.fullPrompt).not.toBe(shown.fullPrompt);
    expect(hidden.fullPrompt).toContain('从顶部内边距');
    expect(hidden.fullPrompt).not.toMatch(/竖条|9\.5 毫米/);
    expect(hidden.fullPrompt).toContain('为「主视觉立绘」预留');
    expect(shown.fullPrompt).toContain('9.5 毫米');
    expect(hidden.layoutBlueprintJson).toBe(shown.layoutBlueprintJson);
    expect(hidden.designTokensJson).toBe(shown.designTokensJson);
    expect(hidden.designTokensCss).toBe(shown.designTokensCss);
  });

  it.each([
    { headerStyle: 'bar', description: '竖条', textColor: '#64452F', usesAccent: true },
    { headerStyle: 'pill', description: '胶囊色块', textColor: '#FFFFFF', usesAccent: true },
    { headerStyle: 'underline', description: '底线', textColor: '#64452F', usesAccent: true },
    { headerStyle: 'minimal', description: '纯文字', textColor: '#64452F', usesAccent: false },
  ] as const)('describes the actual $headerStyle header within its module', ({
    headerStyle, description, textColor, usesAccent,
  }) => {
    const project = createEmptyProject();
    const [board] = project.boards;
    const [hero] = board.modules;
    hero.style = {
      ...hero.style,
      headerStyle,
      accentColor: '#245899',
      titleColor: '#64452F',
      titleFontFamily: 'Noto Serif SC',
      titleFontSizePt: 16.5,
    };

    const { fullPrompt } = buildBoardPrompt(project, board);
    const heroParagraph = fullPrompt.split('\n\n').find((part) => part.startsWith('将「角色主视觉」'));

    expect(heroParagraph).toContain(description);
    expect(heroParagraph).toContain('Noto Serif SC');
    expect(heroParagraph).toContain('16.5 pt');
    expect(heroParagraph).toContain(textColor);
    expect(heroParagraph?.includes('#245899')).toBe(usesAccent);
  });
});
