import { describe, expect, it } from 'vitest';
import { buildBoardPrompt } from '@/engine/promptBuilder';
import { createEmptyProject, createSampleSeriesProject } from '@/modules/presets/samples';
import type { Asset } from '@/schemas/project';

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
    expect(hidden.fullPrompt).toContain('「主视觉立绘」使用');
    expect(shown.fullPrompt).toContain('9.5 毫米');
    expect(hidden.layoutBlueprintJson).toBe(shown.layoutBlueprintJson);
    expect(hidden.designTokensJson).toBe(shown.designTokensJson);
    expect(hidden.designTokensCss).toBe(shown.designTokensCss);
  });

  it.each(['bar', 'pill', 'underline', 'minimal'] as const)('keeps the title position for %s headers', (headerStyle) => {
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

    expect(heroParagraph).toContain('在区块顶部使用 9.5 毫米高的标题栏');
    expect(heroParagraph).not.toMatch(/竖条|胶囊色块|底线|Noto Serif SC|16\.5 pt|#64452F|#245899/);
  });
});

describe('Content in the finished-board prompt', () => {
  it('treats the uploaded template as the layout authority and delegates visual style', () => {
    const project = createSampleSeriesProject('layout-reference');
    const [board] = project.boards;
    board.showBoardHeader = true;
    board.backgroundColor = '#123456';
    project.theme.titleFont = 'Test Title Font';
    project.theme.bodyFont = 'Test Body Font';

    const moduleWithHeader = board.modules.find((module) => module.showHeader)!;
    moduleWithHeader.xMm = 15;
    moduleWithHeader.yMm = 35;
    moduleWithHeader.style.backgroundColor = '#ABCDEF';
    moduleWithHeader.style.titleFontFamily = 'Test Module Font';

    const prompt = buildBoardPrompt(project, board).fullPrompt;
    const [opening] = prompt.split('\n\n');
    expect(opening).toContain('请生成一张图文齐备、可直接交付的完整 IP 设计展板图片');
    expect(opening).toContain('严格按随本提示词上传的展板模板图排版');
    expect(opening).toContain('以模板图为准');
    expect(opening).toContain('严格按下文的坐标、网格和槽位排版');
    expect(prompt).toContain('距画布左边 15 毫米、距顶边 35 毫米');
    expect(prompt).toContain('自行设计配色、字体、插画风格和装饰');
    expect(prompt).toMatch(/第 \d+ 个色卡位/);
    expect(prompt).not.toMatch(/#[0-9a-f]{6}\b|Test (?:Title|Body|Module) Font|字号为|浅灰影棚背景/i);
  });

  it('uses existing role artwork and copy while filling only the missing slots', () => {
    const project = createEmptyProject('陶艺节展板', '石湾陶艺');
    project.ipProfile.characterName = '陶仔阿钧';
    project.ipProfile.identity = '石湾窑火守护者';
    const [board] = project.boards;
    board.headerTitle = '阿钧的窑火故事';
    const [hero] = board.modules;
    const image = hero.slots.find((slot) => slot.type === 'image')!;
    const caption = hero.slots.find((slot) => slot.type === 'text')!;
    image.assetId = 'hero-image';
    caption.text = '把窑火的温度带给每一件陶器。';
    project.masterAssetId = 'master-image';

    const assets: Asset[] = [
      {
        id: 'master-image',
        projectId: project.id,
        name: '阿钧母版.png',
        category: 'master',
        isMasterLocked: true,
        mimeType: 'image/png',
        width: 200,
        height: 200,
        dataUrl: 'data:image/png;base64,AAAA',
        createdAt: 1,
      },
      {
        id: 'hero-image',
        projectId: project.id,
        name: '现成角色立绘.png',
        category: 'general',
        isMasterLocked: false,
        mimeType: 'image/png',
        width: 200,
        height: 200,
        dataUrl: 'data:image/png;base64,BBBB',
        createdAt: 1,
      },
    ];

    const { fullPrompt, layoutBlueprintJson } = buildBoardPrompt(project, board, { assets });
    expect(fullPrompt).toContain('阿钧母版.png');
    expect(fullPrompt).toContain('直接使用随附图片「现成角色立绘.png」');
    expect(fullPrompt).toContain('陶仔阿钧');
    expect(fullPrompt).toContain('石湾窑火守护者');
    expect(fullPrompt).toContain('阿钧的窑火故事');
    expect(fullPrompt).toContain('「把窑火的温度带给每一件陶器。」');
    expect(fullPrompt).toContain('补齐缺失的图像和文案');
    expect(fullPrompt).not.toMatch(/请双击编辑|文案留待填入|原创角色方案|data:image/);

    expect(layoutBlueprintJson).not.toMatch(/陶仔阿钧|阿钧母版|现成角色立绘|阿钧的窑火故事|把窑火的温度/);
  });

  it('asks the model to invent missing IP and copy for every finished board', () => {
    const project = createSampleSeriesProject('empty-series');
    const [first, second] = project.boards;
    first.headerTitle = '外接文案·主标题';
    first.headerSubtitle = 'SUBTITLE';
    const firstPrompt = buildBoardPrompt(project, first).fullPrompt;
    const secondPrompt = buildBoardPrompt(project, second).fullPrompt;
    for (const prompt of [firstPrompt, secondPrompt]) {
      expect(prompt).toContain('自行创作一个原创 IP 角色');
      expect(prompt).toContain('沿用同一个角色');
      expect(prompt).not.toMatch(/可复用|图文槽位保持空白|原创角色方案|灯芽|苔跳|云梭|浪点/);
    }
    expect(firstPrompt).toContain('创作可直接上板的简体中文文案');
    expect(firstPrompt).toContain('角色外观以随附的角色参考图为准');
    expect(firstPrompt).not.toMatch(/外接文案·主标题|SUBTITLE/);
    expect(firstPrompt).not.toMatch(/文案留待填入|示例角色|请双击编辑/);
    expect(firstPrompt).not.toContain('角色名称 / CHARACTER NAME');
  });

  it('derives missing artwork from an existing theme and name', () => {
    const project = createEmptyProject('海灯巡游', '渔港传统灯船');
    project.ipProfile.characterName = '阿汐';
    const { fullPrompt } = buildBoardPrompt(project, project.boards[0]);

    expect(fullPrompt).toContain('渔港传统灯船');
    expect(fullPrompt).toContain('阿汐');
    expect(fullPrompt).toContain('根据已有主题和角色资料设计统一的原创形象');
    expect(fullPrompt).not.toContain('自行创作一个原创 IP 角色');
  });
});
