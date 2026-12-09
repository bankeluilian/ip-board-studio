import {
  AlignStartHorizontal,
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
  Scan,
  Scissors,
  Search,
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
import { CommitInput } from '@/components/ui/CommitInput';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import type { Board } from '@/schemas/board';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';
import { AlignmentControls } from './AlignmentControls';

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
  const canvasTool = useEditorStore((s) => s.canvasTool);
  const setCanvasTool = useEditorStore((s) => s.setCanvasTool);
  const requestView = useEditorStore((s) => s.requestView);
  const setShowRulers = useEditorStore((s) => s.setShowRulers);
  const selectModules = useEditorStore((s) => s.selectModules);
  const setRoute = useEditorStore((s) => s.setRoute);

  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);
  const canUndo = useProjectStore((s) => s.canUndo());
  const canRedo = useProjectStore((s) => s.canRedo());
  const saveNow = useProjectStore((s) => s.saveNow);
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const updateBoardSettings = useProjectStore((s) => s.updateBoardSettings);
  const groupModules = useProjectStore((s) => s.groupModules);
  const ungroupModules = useProjectStore((s) => s.ungroupModules);
  const duplicateModules = useProjectStore((s) => s.duplicateModules);
  const deleteModules = useProjectStore((s) => s.deleteModules);

  const selectedMods = board.modules.filter((m) =>
    m.visible && selectedModuleIds.includes(m.id),
  );
  const hasSelection = selectedMods.length > 0;
  const hasGroup = selectedMods.some((m) => Boolean(m.groupId));
  const zoomPct = Math.round(zoom * 100);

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
        <div role="group" aria-label="画布工具" className="hidden items-center gap-0.5 min-[440px]:flex">
          <Button variant={canvasTool === 'select' ? 'secondary' : 'ghost'} size="icon-sm"
            onClick={() => setCanvasTool('select')} aria-label="选择工具" aria-pressed={canvasTool === 'select'} title="选择工具（V）">
            <MousePointer2 className="size-3.5" aria-hidden="true" />
          </Button>
          <Button variant={canvasTool === 'hand' ? 'secondary' : 'ghost'} size="icon-sm"
            onClick={() => setCanvasTool('hand')} aria-label="平移画布" aria-pressed={canvasTool === 'hand'} title="抓手（H 或按住空格）">
            <Hand className="size-3.5" aria-hidden="true" />
          </Button>
          <Button variant={canvasTool === 'zoom' ? 'secondary' : 'ghost'} size="icon-sm"
            onClick={() => setCanvasTool('zoom')} aria-label="缩放工具" aria-pressed={canvasTool === 'zoom'} title="缩放工具（Z，按 Alt 点击缩小）">
            <Search className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
        <Separator orientation="vertical" className="mx-1 hidden h-4 min-[440px]:block" />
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
          onClick={() => requestView({ type: 'zoom', zoom: zoom / 1.25 })}
          title="缩小"
          className="hidden min-[480px]:inline-flex"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </Button>
        <CommitInput
          aria-label="缩放比例"
          value={`${zoomPct}%`}
          onCommit={(value) => {
            const next = Number(value.trim().replace(/[%％]$/, ''));
            if (Number.isFinite(next) && next > 0) requestView({ type: 'zoom', zoom: next / 100 });
          }}
          className="h-7 w-[56px] border-transparent px-1 text-center text-[12px] font-semibold studio-tabular hover:border-[var(--border-default)]"
        />
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => requestView({ type: 'zoom', zoom: zoom * 1.25 })}
          title="放大"
          className="hidden min-[480px]:inline-flex"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => requestView({ type: 'fit' })}
          title="适应画布（Ctrl / Cmd + 0）"
          aria-label="适应画布"
        >
          <Maximize2 className="h-3 w-3" />
          <span className="hidden min-[480px]:inline">适应</span>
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
            <DropdownMenuItem onSelect={() => requestView({ type: 'zoom', zoom: 1 })}>
              <ZoomIn className="size-3.5" /> 100% 缩放
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!hasSelection} onSelect={() => requestView({ type: 'selection' })}>
              <Scan className="size-3.5" /> 聚焦所选模块
            </DropdownMenuItem>
            <DropdownMenuSeparator />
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
              checked={canvasTool === 'hand'}
              onCheckedChange={(checked) => setCanvasTool(checked ? 'hand' : 'select')}
            >
              <Hand className="size-3.5" /> 平移画布
            </DropdownMenuCheckboxItem>
            <DropdownMenuItem className="min-[440px]:hidden" onSelect={() => setCanvasTool('select')}>
              <MousePointer2 className="size-3.5" /> 选择工具
            </DropdownMenuItem>
            <DropdownMenuItem className="min-[440px]:hidden" onSelect={() => setCanvasTool('zoom')}>
              <Search className="size-3.5" /> 缩放工具
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Alignment & Distribution */}
        <Popover>
          <PopoverTrigger asChild>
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
          </PopoverTrigger>
          <PopoverContent align="start" aria-label="对齐与分布">
            <AlignmentControls selectedModules={selectedMods} />
          </PopoverContent>
        </Popover>

        {selectedModuleIds.length >= 2 && (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => groupModules(selectedModuleIds)}
            title="编组选中模块（Ctrl / Cmd + G）"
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
            title="解组（Ctrl / Cmd + Shift + G）"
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
