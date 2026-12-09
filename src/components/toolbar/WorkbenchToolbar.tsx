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
  ChevronDown,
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
  SlidersHorizontal,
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
  DropdownMenuCheckboxItem,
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
    <div className="flex shrink-0 items-center justify-between gap-1.5 border-b border-[var(--border-default)] bg-[var(--surface-raised)] px-2 py-1.5 sm:px-3">
      <div className="flex min-w-0 items-center gap-0.5 overflow-x-auto p-0.5 [scrollbar-width:none] [&>*]:shrink-0 [&::-webkit-scrollbar]:hidden">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={clearSelection}
          title="选择工具 / 清除选择 (Esc)"
          className="hidden min-[440px]:inline-flex"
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
          className="hidden min-[480px]:inline-flex"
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
          className="hidden min-[480px]:inline-flex"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={requestFit}
          title="适应画布"
          aria-label="适应画布"
        >
          <Maximize2 className="h-3 w-3" />
          <span className="hidden min-[480px]:inline">适应</span>
        </Button>
        <Button
          variant={isPanningMode ? 'secondary' : 'ghost'}
          size="xs"
          onClick={() => setPanningMode(!isPanningMode)}
          title="抓手平移画布 (或按住 Space 拖动)"
          aria-label="平移画布"
          aria-pressed={isPanningMode}
          className={`hidden min-[440px]:inline-flex ${isPanningMode ? 'text-[var(--accent-text)]' : ''}`}
        >
          <Hand className="h-3 w-3" />
          <span className="hidden sm:inline">平移</span>
        </Button>

        <Separator orientation="vertical" className="mx-1 h-4" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" aria-label="视图选项" title="视图选项">
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">视图</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuCheckboxItem checked={showRulers} onCheckedChange={setShowRulers}>
              <Ruler className="size-3.5" /> 毫米标尺
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={board.showGrid}
              onCheckedChange={(checked) => updateBoardSettings({ showGrid: checked })}
            >
              <Grid className="size-3.5" /> 画布网格
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={board.showSafeMargin}
              onCheckedChange={(checked) => updateBoardSettings({ showSafeMargin: checked })}
            >
              <Shield className="size-3.5" /> 安全边距
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={board.bleedMm > 0}
              onCheckedChange={(checked) => updateBoardSettings({ bleedMm: checked ? 3 : 0, showCropMarks: checked })}
            >
              <Scissors className="size-3.5" /> 印刷出血与裁切线
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem
              checked={board.snapEnabled}
              onCheckedChange={(checked) => updateBoardSettings({ snapEnabled: checked })}
            >
              <Magnet className="size-3.5" /> 智能吸附
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator className="min-[440px]:hidden" />
            <DropdownMenuCheckboxItem
              className="min-[440px]:hidden"
              checked={isPanningMode}
              onCheckedChange={setPanningMode}
            >
              <Hand className="size-3.5" /> 平移画布
            </DropdownMenuCheckboxItem>
            <DropdownMenuItem className="min-[440px]:hidden" onSelect={clearSelection}>
              <MousePointer2 className="size-3.5" /> 清除选择
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Alignment & Distribution */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              disabled={!hasSelection}
              aria-label="对齐与分布"
              title="对齐与分布"
              className="max-sm:disabled:hidden"
            >
              <AlignStartHorizontal className="h-3 w-3" />
              <span className="hidden lg:inline">对齐</span>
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

      <div className="flex shrink-0 items-center gap-1 border-l border-[var(--border-subtle)] pl-1.5 sm:gap-2 sm:pl-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" aria-label="AI 与模板工具" title="AI 与模板工具">
              <Sparkles className="size-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>AI<span className="hidden min-[480px]:inline"> 工具</span></span>
              <ChevronDown className="hidden size-3 text-[var(--text-muted)] sm:block" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onOpenAIPlanner}>
              <Sparkles className="size-3.5" /> AI 内容规划
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onOpenAILayout}>
              <LayoutTemplate className="size-3.5" /> AI 自动布局
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onOpenAIStyle}>
              <Palette className="size-3.5" /> AI 风格提取
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onOpenAIConfig}>
              <KeyRound className="size-3.5" /> 模型设置
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onOpenSaveTemplate}>
              <BookmarkPlus className="size-3.5" /> 存为模板
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <span role="status" className="hidden text-xs text-[var(--text-muted)] md:inline">{saveStatusText}</span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void saveNow()}
          title="立即保存到 IndexedDB (Ctrl+S)"
          aria-label="保存"
        >
          <Save className="size-3.5" aria-hidden="true" />
          <span className="hidden min-[520px]:inline">保存</span>
        </Button>
        <Button
          variant="default"
          size="sm"
          onClick={() => setRoute('export')}
          aria-label="导出中心"
        >
          <Download className="size-3.5" aria-hidden="true" />
          导出
        </Button>
      </div>
    </div>
  );
}
