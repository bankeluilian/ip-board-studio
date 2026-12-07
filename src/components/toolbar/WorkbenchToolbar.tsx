import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  BookmarkPlus,
  Copy,
  Download,
  Grid,
  Group,
  Hand,
  KeyRound,
  LayoutTemplate,
  Magnet,
  Maximize2,
  MousePointer2,
  Palette,
  Redo2,
  Ruler,
  Save,
  Scissors,
  Shield,
  Sparkles,
  Trash2,
  Undo2,
  Ungroup,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import type { Board } from '@/schemas/board';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';

interface WorkbenchToolbarProps {
  board: Board;
  onOpenAIPlanner: () => void;
  onOpenAILayout: () => void;
  onOpenAIStyle: () => void;
  onOpenAIConfig: () => void;
  onOpenSaveTemplate: () => void;
}

export function WorkbenchToolbar({
  board,
  onOpenAIPlanner,
  onOpenAILayout,
  onOpenAIStyle,
  onOpenAIConfig,
  onOpenSaveTemplate,
}: WorkbenchToolbarProps) {
  const zoom = useEditorStore((s) => s.zoom);
  const showRulers = useEditorStore((s) => s.showRulers);
  const selectedModuleIds = useEditorStore((s) => s.selectedModuleIds);
  const isPanningMode = useEditorStore((s) => s.isPanningMode);
  const setZoom = useEditorStore((s) => s.setZoom);
  const setShowRulers = useEditorStore((s) => s.setShowRulers);
  const setPanningMode = useEditorStore((s) => s.setPanningMode);
  const requestFit = useEditorStore((s) => s.requestFit);
  const selectModules = useEditorStore((s) => s.selectModules);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const setRoute = useEditorStore((s) => s.setRoute);

  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const canUndo = useProjectStore((s) => s.canUndo());
  const canRedo = useProjectStore((s) => s.canRedo());
  const saveNow = useProjectStore((s) => s.saveNow);
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const updateBoardSettings = useProjectStore((s) => s.updateBoardSettings);
  const alignSelected = useProjectStore((s) => s.alignSelected);
  const distributeSelected = useProjectStore((s) => s.distributeSelected);
  const groupModules = useProjectStore((s) => s.groupModules);
  const ungroupModules = useProjectStore((s) => s.ungroupModules);
  const duplicateModules = useProjectStore((s) => s.duplicateModules);
  const deleteModules = useProjectStore((s) => s.deleteModules);

  const selectedMods = board.modules.filter((m) =>
    selectedModuleIds.includes(m.id),
  );
  const hasSelection = selectedMods.length > 0;
  const hasGroup = selectedMods.some((m) => Boolean(m.groupId));
  const zoomPct = Math.round(zoom * 100);
  const zoomChoices = Array.from(
    new Set([zoomPct, 25, 40, 50, 75, 100, 150, 200]),
  ).sort((a, b) => a - b);

  const saveStatusText =
    saveStatus === 'saving'
      ? '保存中...'
      : saveStatus === 'dirty'
        ? '待保存'
        : saveStatus === 'error'
          ? '异常'
          : '已保存';

  return (
    /* Desktop wraps the groups onto a second row when the window is narrow.
       On phones wrapping costs a third of the viewport height, so the toolbar
       becomes a single horizontally scrollable strip instead. */
    <div className="flex flex-nowrap items-center justify-between gap-1.5 overflow-x-auto border-b border-[var(--border-default)] bg-[var(--surface-panel)] px-2.5 py-1.5 md:flex-wrap">
      {/* Left group: Selection, History, View Helpers, Align & Group */}
      <div className="flex shrink-0 flex-nowrap items-center gap-0.5 md:flex-wrap">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={clearSelection}
          title="选择工具 / 清除选择 (Esc)"
        >
          <MousePointer2 className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={!canUndo}
          onClick={undo}
          title="撤销 (Ctrl+Z)"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={!canRedo}
          onClick={redo}
          title="重做 (Ctrl+Shift+Z)"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </Button>

        <Separator orientation="vertical" className="mx-1 h-4" />

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setZoom(zoom - 0.1)}
          title="缩小"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </Button>
        <select
          aria-label="缩放比例"
          value={String(zoomPct)}
          onChange={(e) => setZoom(Number(e.target.value) / 100)}
          className="h-6 rounded bg-transparent px-1 text-[12px] font-semibold text-[var(--text-secondary)] studio-tabular focus:outline-none cursor-pointer"
        >
          {zoomChoices.map((v) => (
            <option key={v} value={v}>
              {v}%
            </option>
          ))}
        </select>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setZoom(zoom + 0.1)}
          title="放大"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={requestFit}
          title="适应画布"
        >
          <Maximize2 className="h-3 w-3" />
          适应
        </Button>
        <Button
          variant={isPanningMode ? 'secondary' : 'ghost'}
          size="xs"
          onClick={() => setPanningMode(!isPanningMode)}
          title="抓手平移画布 (或按住 Space 拖动)"
          className={isPanningMode ? 'border-[var(--accent)] text-[var(--accent-text)]' : ''}
        >
          <Hand className="h-3 w-3" />
          平移
        </Button>

        <Separator orientation="vertical" className="mx-1 h-4" />

        <Button
          variant={showRulers ? 'secondary' : 'ghost'}
          size="xs"
          onClick={() => setShowRulers(!showRulers)}
          title="显示/隐藏 mm 刻度尺"
        >
          <Ruler className="h-3 w-3" />
          标尺
        </Button>
        <Button
          variant={board.showGrid ? 'secondary' : 'ghost'}
          size="xs"
          onClick={() => updateBoardSettings({ showGrid: !board.showGrid })}
          title="显示/隐藏网格"
        >
          <Grid className="h-3 w-3" />
          网格
        </Button>
        <Button
          variant={board.showSafeMargin ? 'secondary' : 'ghost'}
          size="xs"
          onClick={() =>
            updateBoardSettings({ showSafeMargin: !board.showSafeMargin })
          }
          title="显示/隐藏安全边距"
        >
          <Shield className="h-3 w-3" />
          边距
        </Button>
        <Button
          variant={board.bleedMm > 0 ? 'secondary' : 'ghost'}
          size="xs"
          onClick={() =>
            updateBoardSettings({
              bleedMm: board.bleedMm > 0 ? 0 : 3,
              showCropMarks: board.bleedMm === 0,
            })
          }
          title="切换 3mm 印刷出血与裁切线"
        >
          <Scissors className="h-3 w-3" />
          出血
        </Button>
        <Button
          variant={board.snapEnabled ? 'secondary' : 'ghost'}
          size="xs"
          onClick={() => updateBoardSettings({ snapEnabled: !board.snapEnabled })}
          className={board.snapEnabled ? 'text-[var(--accent-text)]' : ''}
          title="智能吸附开关"
        >
          <Magnet className="h-3 w-3" />
          吸附
        </Button>

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* Alignment & Distribution */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="xs" disabled={!hasSelection}>
              <AlignStartHorizontal className="h-3 w-3" />
              对齐与分布
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem
              onClick={() => alignSelected(selectedModuleIds, 'left')}
            >
              <AlignStartHorizontal className="h-3.5 w-3.5" /> 左对齐
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => alignSelected(selectedModuleIds, 'center-h')}
            >
              <AlignCenterHorizontal className="h-3.5 w-3.5" /> 水平居中
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => alignSelected(selectedModuleIds, 'right')}
            >
              <AlignEndHorizontal className="h-3.5 w-3.5" /> 右对齐
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => alignSelected(selectedModuleIds, 'top')}
            >
              <AlignStartVertical className="h-3.5 w-3.5" /> 顶对齐
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => alignSelected(selectedModuleIds, 'middle-v')}
            >
              <AlignCenterVertical className="h-3.5 w-3.5" /> 垂直居中
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => alignSelected(selectedModuleIds, 'bottom')}
            >
              <AlignEndVertical className="h-3.5 w-3.5" /> 底对齐
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={selectedModuleIds.length < 3}
              onClick={() => distributeSelected(selectedModuleIds, 'horizontal')}
            >
              <AlignHorizontalSpaceAround className="h-3.5 w-3.5" /> 水平等间距分布 (≥3个)
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={selectedModuleIds.length < 3}
              onClick={() => distributeSelected(selectedModuleIds, 'vertical')}
            >
              <AlignVerticalSpaceAround className="h-3.5 w-3.5" /> 垂直等间距分布 (≥3个)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {selectedModuleIds.length >= 2 && (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => groupModules(selectedModuleIds)}
            title="编组选中模块"
          >
            <Group className="h-3 w-3" />
            编组
          </Button>
        )}
        {hasGroup && (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => ungroupModules(selectedModuleIds)}
            title="解组"
          >
            <Ungroup className="h-3 w-3" />
            解组
          </Button>
        )}
        {hasSelection && (
          <>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                const clones = duplicateModules(selectedModuleIds);
                if (clones.length > 0) selectModules(clones);
              }}
              title="复制模块 (Ctrl+D)"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                deleteModules(selectedModuleIds);
                selectModules([]);
              }}
              title="删除未锁定模块 (Delete)"
            >
              <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
            </Button>
          </>
        )}
      </div>

      {/* Right group: AI Studio + Model Config + Save + Export */}
      <div className="flex shrink-0 flex-nowrap items-center gap-1 md:flex-wrap">
        <Button variant="outline" size="xs" onClick={onOpenAIPlanner}>
          <Sparkles className="h-3 w-3 text-[var(--accent)]" />
          AI 内容规划
        </Button>
        <Button variant="outline" size="xs" onClick={onOpenAILayout}>
          <LayoutTemplate className="h-3 w-3 text-[var(--accent)]" />
          AI 自动布局
        </Button>
        <Button variant="outline" size="xs" onClick={onOpenAIStyle}>
          <Palette className="h-3 w-3 text-[var(--accent)]" />
          AI 风格提取
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onOpenAIConfig}
          title="配置远程大模型 API（BYOK）"
        >
          <KeyRound className="h-3.5 w-3.5" />
        </Button>

        <Separator orientation="vertical" className="mx-0.5 h-4" />

        <Button
          variant="ghost"
          size="xs"
          onClick={onOpenSaveTemplate}
          title="将当前展板保存为可编辑模板"
        >
          <BookmarkPlus className="h-3 w-3" />
          存为模板
        </Button>

        <span className="text-[12px] text-[var(--text-muted)]">{saveStatusText}</span>
        <Button
          variant="secondary"
          size="xs"
          onClick={() => void saveNow()}
          title="立即保存到 IndexedDB (Ctrl+S)"
        >
          <Save className="h-3 w-3" />
          保存
        </Button>
        <Button
          variant="default"
          size="xs"
          onClick={() => setRoute('export')}
        >
          <Download className="h-3 w-3" />
          导出中心
        </Button>
      </div>
    </div>
  );
}
