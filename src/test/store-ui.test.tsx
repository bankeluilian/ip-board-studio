import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { InspectorPanel } from '@/components/inspector/InspectorPanel';
import { FontStatusPanel } from '@/components/inspector/FontStatusPanel';
import { ModuleLibraryPanel } from '@/components/library/ModuleLibraryPanel';
import { ExportPage } from '@/components/pages/ExportPage';
import { HomePage } from '@/components/pages/HomePage';
import { TemplatesPage } from '@/components/pages/TemplatesPage';
import { WorkbenchPage } from '@/components/pages/WorkbenchPage';
import { CANVAS_UI_COLORS } from '@/engine/canvas';
import { BUILTIN_TEMPLATES } from '@/modules/presets/templates';
import { listProjectAssets } from '@/services/storage';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';

describe('Project Store Workflow & Undo/Redo + Series Boards', () => {
  beforeEach(async () => {
    await useProjectStore.getState().initialize();
    useEditorStore.getState().clearSelection();
  });

  it('creates project, adds/updates/undoes/redoes modules, groups, locks, and syncs global theme', async () => {
    const store = useProjectStore.getState();
    const createdProj = await store.createNewProject('测试文旅 IP', '茶文化少年 IP', 'A3_PORTRAIT');
    if (!createdProj) throw new Error('Test project creation failed');
    expect(createdProj.boards).toHaveLength(1);
    const initialCount = createdProj.boards[0].modules.length;

    const added = useProjectStore.getState().addModuleFromDefinition('char_turnaround', 20, 40);
    expect(added).not.toBeNull();
    expect(useProjectStore.getState().currentProject?.boards[0].modules.length).toBe(initialCount + 1);

    // Move & undo
    useProjectStore.getState().updateModule(added!.id, { xMm: 55, yMm: 80 });
    expect(
      useProjectStore.getState().currentProject?.boards[0].modules.find((m) => m.id === added!.id)?.xMm,
    ).toBe(55);

    useProjectStore.getState().undo();
    expect(
      useProjectStore.getState().currentProject?.boards[0].modules.find((m) => m.id === added!.id)?.xMm,
    ).toBe(20);

    useProjectStore.getState().redo();
    expect(
      useProjectStore.getState().currentProject?.boards[0].modules.find((m) => m.id === added!.id)?.xMm,
    ).toBe(55);

    // Lock prevents deletion
    useProjectStore.getState().toggleLockModules([added!.id]);
    useProjectStore.getState().deleteModules([added!.id]);
    expect(
      useProjectStore.getState().currentProject?.boards[0].modules.some((m) => m.id === added!.id),
    ).toBe(true);

    // Group & ungroup
    const mods = useProjectStore.getState().currentProject!.boards[0].modules;
    useProjectStore.getState().groupModules([mods[0].id, mods[1].id]);
    const grouped = useProjectStore.getState().currentProject!.boards[0].modules;
    expect(grouped[0].groupId).toBeTruthy();
    expect(grouped[0].groupId).toBe(grouped[1].groupId);

    useProjectStore.getState().ungroupModules([mods[0].id]);
    expect(useProjectStore.getState().currentProject!.boards[0].modules[0].groupId).toBeUndefined();

    // Add series board and sync global theme
    const board2 = useProjectStore.getState().addBoard({ title: '02 · 文创产品', role: '文创产品' });
    expect(board2).not.toBeNull();
    expect(useProjectStore.getState().currentProject!.boards).toHaveLength(2);

    useProjectStore.getState().updateTheme({ accentColor: '#2A7B6F' }, true);
    const updatedBoards = useProjectStore.getState().currentProject!.boards;
    expect(updatedBoards[0].modules[0].style.accentColor).toBe('#2A7B6F');

    // Save current board as template
    const tpl = await useProjectStore
      .getState()
      .saveCurrentBoardAsTemplate('测试自定义模板', '国潮风', '自动测试模板');
    expect(tpl).not.toBeNull();
    expect(useProjectStore.getState().customTemplates.some((t) => t.id === tpl!.id)).toBe(true);

    await useProjectStore.getState().saveNow();
    expect(useProjectStore.getState().saveStatus).toBe('saved');
  });
});

describe('UI Components Integration', () => {
  beforeEach(async () => {
    await useProjectStore.getState().initialize();
    useEditorStore.getState().clearSelection();
  });

  it('renders HomePage with sample project and templates', () => {
    render(<HomePage onOpenNewProject={() => {}} />);
    expect(screen.getByText(/IP Board Studio/)).toBeInTheDocument();
    expect(screen.getByText(/最近编辑项目/)).toBeInTheDocument();
    expect(screen.getByText(/可编辑模板推荐/)).toBeInTheDocument();
  });

  it('filters TemplatesPage across categories and creates clean default project with no sample SVG assets', async () => {
    render(<TemplatesPage />);
    expect(screen.getByText(/模板中心/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '国潮风' }));
    expect(screen.getByText('模板1')).toBeInTheDocument();
    expect(screen.getByText('模板6')).toBeInTheDocument();

    const tpl1 = BUILTIN_TEMPLATES.find((t) => t.id === 'tpl_guochao_tea_panorama')!;
    let created!: Awaited<ReturnType<ReturnType<typeof useProjectStore.getState>['createFromTemplate']>>;
    await act(async () => {
      created = await useProjectStore.getState().createFromTemplate(tpl1, '模板1测试');
    });
    if (!created) throw new Error('Test template creation failed');
    expect(created.masterAssetId).toBeUndefined();
    expect(created.theme.name).toBe('模板样式 1（默认）');
    expect(JSON.stringify(created)).not.toContain('茶灵小芽');
    expect(JSON.stringify(created)).not.toContain('#6BA96B');
    const storedAssets = await listProjectAssets(created.id);
    expect(storedAssets).toHaveLength(0);
  });

  it('searches ModuleLibraryPanel, switches to 素材 tab, and inserts module', async () => {
    const project = useProjectStore.getState().currentProject!;
    const board =
      project.boards.find((b) => b.id === project.activeBoardId) ??
      project.boards[0];
    const startCount = board.modules.length;

    render(<ModuleLibraryPanel board={board} onOpenShortcuts={() => {}} />);
    const searchInput = screen.getByPlaceholderText(/搜索/);
    fireEvent.change(searchInput, { target: { value: '表情包' } });
    expect(screen.getByText('表情包')).toBeInTheDocument();

    const addButtons = screen.getAllByTitle('一键添加到画布');
    fireEvent.click(addButtons[0]);

    await waitFor(() => {
      const updatedBoard = useProjectStore
        .getState()
        .currentProject!.boards.find((b) => b.id === board.id)!;
      expect(updatedBoard.modules.length).toBe(startCount + 1);
    });

    fireEvent.click(screen.getByRole('button', { name: /素材/ }));
    expect(screen.getByText(/批量上传图片/)).toBeInTheDocument();
  });

  it('switches InspectorPanel across canvas, module, real-time prompts, and QA tabs', () => {
    const project = useProjectStore.getState().currentProject!;
    const board = project.boards[0];

    const { rerender } = render(
      <InspectorPanel
        project={project}
        board={board}
        onOpenImageCrop={() => {}}
      />,
    );
    expect(screen.getByText('展板设置与尺寸')).toBeInTheDocument();
    expect(screen.getByText(/全局视觉规范/)).toBeInTheDocument();

    act(() => {
      useEditorStore.getState().selectModules([board.modules[0].id]);
    });
    rerender(
      <InspectorPanel
        project={project}
        board={board}
        onOpenImageCrop={() => {}}
      />,
    );
    expect(screen.getByText('位置与尺寸 (mm)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '样式与提示词' }));
    expect(screen.getByText('复制当前提示词')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /质检/ }));
    expect(screen.getByText('展板交付质检评分')).toBeInTheDocument();
  });

  it('mounts full WorkbenchPage with collapsible 3-column panels and switches right-panel tabs cleanly', async () => {
    await useProjectStore.getState().openProject('proj_sample_series');
    render(<WorkbenchPage />);

    // All three columns plus the bottom strip render expanded by default.
    expect(screen.getByText('模块与素材库')).toBeInTheDocument();
    expect(screen.getByText('展板画布')).toBeInTheDocument();
    expect(screen.getByText('系列展板')).toBeInTheDocument();
    expect(screen.getByText('属性检查与实时输出')).toBeInTheDocument();

    // Switch left panel to 图层 and select 角色主视觉
    fireEvent.click(screen.getByRole('button', { name: /图层/ }));
    const heroLabels = screen.getAllByText('角色主视觉');
    fireEvent.click(heroLabels[heroLabels.length - 1]);

    expect(screen.getByRole('button', { name: '返回画布' })).toBeInTheDocument();

    // Switch module sub-tab to 内容
    fireEvent.click(screen.getByRole('button', { name: /^内容\s*\(/ }));
    expect(screen.getByText('内部结构排布模式')).toBeInTheDocument();

    // Switch right-panel top tab to 样式与提示词
    fireEvent.click(screen.getByRole('button', { name: '样式与提示词' }));
    expect(screen.getByText('复制当前提示词')).toBeInTheDocument();

    // Switch right-panel top tab to 质检
    fireEvent.click(screen.getByRole('button', { name: /质检/ }));
    expect(screen.getByText('展板交付质检评分')).toBeInTheDocument();
  });

  it('switches workbench tools with H, Z and V and leaves a typing field in control of its input', async () => {
    await useProjectStore.getState().openProject('proj_sample_series');
    render(<WorkbenchPage />);

    fireEvent.keyDown(window, { key: 'h' });
    expect(screen.getByRole('button', { name: '平移画布' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(window, { key: 'z' });
    expect(screen.getByRole('button', { name: '缩放工具' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(window, { key: 'v' });
    expect(screen.getByRole('button', { name: '选择工具' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(screen.getByRole('textbox', { name: '搜索模块' }), { key: 'h' });
    expect(screen.getByRole('button', { name: '选择工具' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('collapses each side panel to a rail and restores it', async () => {
    await useProjectStore.getState().openProject('proj_sample_series');
    render(<WorkbenchPage />);

    fireEvent.click(screen.getByRole('button', { name: '收起模块与素材库' }));
    expect(screen.queryByText('模块与素材库')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '展开模块库' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '收起属性检查面板' }));
    expect(screen.queryByText('属性检查与实时输出')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '展开属性' })).toBeInTheDocument();

    // Restore both from the rails.
    fireEvent.click(screen.getByRole('button', { name: '展开模块库' }));
    fireEvent.click(screen.getByRole('button', { name: '展开属性' }));
    expect(screen.getByText('模块与素材库')).toBeInTheDocument();
    expect(screen.getByText('属性检查与实时输出')).toBeInTheDocument();
  });

  it('collapses the bottom pages bar to a thin strip and back', async () => {
    await useProjectStore.getState().openProject('proj_sample_series');
    render(<WorkbenchPage />);

    fireEvent.click(screen.getByRole('button', { name: '收起系列展板' }));
    expect(screen.getByRole('button', { name: '展开系列展板' })).toBeInTheDocument();
    // The sync/add actions only exist in the expanded bar.
    expect(screen.queryByRole('button', { name: /新增展板/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '展开系列展板' }));
    expect(screen.getByRole('button', { name: /新增展板/ })).toBeInTheDocument();
  });

  it('uses concrete hex values for Konva canvas colors rather than CSS variables', () => {
    for (const color of Object.values(CANVAS_UI_COLORS)) {
      expect(color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('renders multi-board font scope switcher in FontStatusPanel', () => {
    render(
      <FontStatusPanel
        report={{
          ok: true,
          errorCount: 0,
          warningCount: 0,
          usages: [],
          families: ['Noto Sans SC'],
          issues: [],
        }}
        checking={false}
        loading={false}
        onLoadFonts={() => {}}
        scope="project"
        boardCount={3}
        onScopeChange={() => {}}
      />,
    );
    expect(screen.getByText('全部 1 款字体可正常导出（已覆盖 3 页）')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '当前展板' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '全部 3 页' })).toBeInTheDocument();
  });

  it('checks all boards by default in ExportPage and switches to current board scope', async () => {
    const project = await useProjectStore
      .getState()
      .createNewProject('系列字检测试', '茶灵 IP', 'A3_PORTRAIT');
    if (!project) throw new Error('Test project creation failed');
    const secondBoard = useProjectStore.getState().addBoard({ title: '第二页' });
    expect(secondBoard).not.toBeNull();
    useProjectStore.getState().setActiveBoard(project.boards[0].id);

    // Put an unknown font only on the second board so series check surfaces it while board 1 is clean.
    const secondTextMod = secondBoard!.modules.find((m) =>
      m.slots.some((s) => s.type === 'text'),
    );
    if (secondTextMod) {
      const textSlot = secondTextMod.slots.find((s) => s.type === 'text')!;
      useProjectStore
        .getState()
        .updateModuleSlot(secondTextMod.id, textSlot.id, { fontFamily: 'Custom Missing Face' });
    } else {
      useProjectStore.getState().setActiveBoard(secondBoard!.id);
      const added = useProjectStore.getState().addModuleFromDefinition('profile_story', 20, 40);
      expect(added).not.toBeNull();
      const textSlot = added!.slots.find((s) => s.type === 'text')!;
      useProjectStore
        .getState()
        .updateModuleSlot(added!.id, textSlot.id, { fontFamily: 'Custom Missing Face' });
      useProjectStore.getState().setActiveBoard(project.boards[0].id);
    }

    render(<ExportPage />);

    expect(
      screen.getByRole('button', { name: '灰度排版参考图' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '下载参考图 PNG' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '复制提示词' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '导出 TXT' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '当前画布' }));
    expect(screen.getByRole('button', { name: '当前画布' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '下载画布 PNG' })).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText('字体「Custom Missing Face」不在内置清单中'),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: '当前展板' }));
    await waitFor(() => {
      expect(
        screen.queryByText('字体「Custom Missing Face」不在内置清单中'),
      ).not.toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: '导出 TXT' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '复制提示词' })).toBeInTheDocument();
    expect(
      screen.queryAllByRole('tab', { name: /Midjourney|Flux|结构化 JSON|分模块|负面约束/ }),
    ).toHaveLength(0);
  });
});
