import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useEffect, useRef, useState } from 'react';
import { Shapes, SlidersHorizontal, X } from 'lucide-react';
import { BoardCanvas } from '@/components/canvas/BoardCanvas';
import { AIAutoLayoutModal } from '@/components/editor/AIAutoLayoutModal';
import { AIConfigModal } from '@/components/editor/AIConfigModal';
import { AIPlannerModal } from '@/components/editor/AIPlannerModal';
import { AIStyleAnalyzerModal } from '@/components/editor/AIStyleAnalyzerModal';
import { ImageCropModal } from '@/components/editor/ImageCropModal';
import { QuickTextEditModal } from '@/components/editor/QuickTextEditModal';
import { SaveTemplateModal } from '@/components/editor/SaveTemplateModal';
import { ShortcutsModal } from '@/components/editor/ShortcutsModal';
import { InspectorPanel } from '@/components/inspector/InspectorPanel';
import { PanelRail } from '@/components/layout/PanelRail';
import { ModuleLibraryPanel } from '@/components/library/ModuleLibraryPanel';
import { SeriesPagesBar } from '@/components/pages-bar/SeriesPagesBar';
import { WorkbenchToolbar } from '@/components/toolbar/WorkbenchToolbar';
import { Button } from '@/components/ui/button';
import type { ImageSlot, ModuleDefinition } from '@/schemas/module';
import type { Asset } from '@/schemas/project';
import { useEditorStore, type CanvasTool } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';
import { readImageFileAsDataUrl } from '@/utils/image';
import { roundMm } from '@/utils/units';
import { ignoresWorkbenchKeys } from '@/utils/workbenchKeys';

const TOOL_KEYS: Partial<Record<string, CanvasTool>> = { v: 'select', h: 'hand', z: 'zoom' };

export function WorkbenchPage() {
  const currentProject = useProjectStore((s) => s.currentProject);
  const assets = useProjectStore((s) => s.assets);
  const updateModulesBatch = useProjectStore((s) => s.updateModulesBatch);
  const updateModuleSlot = useProjectStore((s) => s.updateModuleSlot);
  const addAsset = useProjectStore((s) => s.addAsset);
  const duplicateModules = useProjectStore((s) => s.duplicateModules);
  const pasteModules = useProjectStore((s) => s.pasteModules);
  const deleteModules = useProjectStore((s) => s.deleteModules);
  const groupModules = useProjectStore((s) => s.groupModules);
  const ungroupModules = useProjectStore((s) => s.ungroupModules);
  const reorderZIndex = useProjectStore((s) => s.reorderZIndex);
  const saveNow = useProjectStore((s) => s.saveNow);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);

  const selectedModuleIds = useEditorStore((s) => s.selectedModuleIds);
  const selectModules = useEditorStore((s) => s.selectModules);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const setActiveSlotId = useEditorStore((s) => s.setActiveSlotId);
  const clipboard = useEditorStore((s) => s.clipboard);
  const setClipboard = useEditorStore((s) => s.setClipboard);
  const setCanvasTool = useEditorStore((s) => s.setCanvasTool);
  const requestView = useEditorStore((s) => s.requestView);
  const leftPanelOpen = useEditorStore((s) => s.leftPanelOpen);
  const rightPanelOpen = useEditorStore((s) => s.rightPanelOpen);
  const pagesBarOpen = useEditorStore((s) => s.pagesBarOpen);
  const toggleLeftPanel = useEditorStore((s) => s.toggleLeftPanel);
  const toggleRightPanel = useEditorStore((s) => s.toggleRightPanel);
  const togglePagesBar = useEditorStore((s) => s.togglePagesBar);
  const toggleAllPanels = useEditorStore((s) => s.toggleAllPanels);

  const [draggingItem, setDraggingItem] = useState<
    { kind: 'module'; def: ModuleDefinition } | { kind: 'asset'; asset: Asset } | null
  >(null);
  const [aiPlannerOpen, setAiPlannerOpen] = useState(false);
  const [aiLayoutOpen, setAiLayoutOpen] = useState(false);
  const [aiStyleOpen, setAiStyleOpen] = useState(false);
  const [aiConfigOpen, setAiConfigOpen] = useState(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [cropTarget, setCropTarget] = useState<{
    moduleId: string;
    slot: ImageSlot;
  } | null>(null);
  const [textEditTarget, setTextEditTarget] = useState<{
    moduleId: string;
    slotId: string;
  } | null>(null);
  /** Which panel the mobile bottom sheet is showing, if any. */
  const [mobileSheet, setMobileSheet] = useState<
    'library' | 'inspector' | null
  >(null);

  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);
  const quickUploadRef = useRef<HTMLInputElement | null>(null);
  const quickUploadSlotRef = useRef<{ moduleId: string; slotId: string } | null>(null);

  const activeBoard =
    currentProject?.boards.find((b) => b.id === currentProject.activeBoardId) ??
    currentProject?.boards[0] ??
    null;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  // Full Studio Keyboard Shortcuts
  useEffect(() => {
    if (!activeBoard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const meta = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (meta && !e.altKey && key === 's') {
        e.preventDefault();
        void saveNow();
        return;
      }

      if (ignoresWorkbenchKeys(e)) return;

      const plain = !meta && !e.altKey;
      const tool = plain && !e.shiftKey ? TOOL_KEYS[key] : undefined;
      if (tool) {
        e.preventDefault();
        setCanvasTool(tool);
        return;
      }
      if (meta && !e.altKey && !e.shiftKey && (key === '0' || key === '1')) {
        e.preventDefault();
        requestView(key === '0' ? { type: 'fit' } : { type: 'zoom', zoom: 1 });
        return;
      }
      if (!e.altKey && (key === '+' || key === '=' || key === '-')) {
        e.preventDefault();
        const zoom = useEditorStore.getState().zoom;
        requestView({ type: 'zoom', zoom: zoom * (key === '-' ? 1 / 1.25 : 1.25) });
        return;
      }
      if (meta && !e.altKey && key === 'g' && selectedModuleIds.length > 0) {
        e.preventDefault();
        if (e.shiftKey) ungroupModules(selectedModuleIds);
        else groupModules(selectedModuleIds);
        return;
      }
      if (meta && !e.altKey && selectedModuleIds.length > 0 && (e.code === 'BracketLeft' || e.code === 'BracketRight')) {
        e.preventDefault();
        const forward = e.code === 'BracketRight';
        reorderZIndex(selectedModuleIds, forward ? (e.shiftKey ? 'front' : 'forward') : (e.shiftKey ? 'back' : 'backward'));
        return;
      }

      if (plain && e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      // Panel toggles. Backslash is the Figma-style "hide UI" key; the brackets
      // give per-panel control for when only one side is in the way.
      if (plain && e.key === '\\') {
        e.preventDefault();
        toggleAllPanels();
        return;
      }
      if (plain && e.key === '[') {
        e.preventDefault();
        toggleLeftPanel();
        return;
      }
      if (plain && e.key === ']') {
        e.preventDefault();
        toggleRightPanel();
        return;
      }
      if (plain && e.key === '`') {
        e.preventDefault();
        togglePagesBar();
        return;
      }
      if (meta && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (meta && key === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (meta && key === 'a') {
        e.preventDefault();
        selectModules(activeBoard.modules.filter((m) => m.visible).map((m) => m.id));
        return;
      }
      if (meta && key === 'c' && selectedModuleIds.length > 0) {
        e.preventDefault();
        const mods = activeBoard.modules.filter((m) =>
          selectedModuleIds.includes(m.id),
        );
        setClipboard(mods);
        return;
      }
      if (meta && key === 'v' && clipboard.length > 0) {
        e.preventDefault();
        const ids = pasteModules(clipboard);
        if (ids.length > 0) selectModules(ids);
        return;
      }
      if (meta && key === 'd' && selectedModuleIds.length > 0) {
        e.preventDefault();
        const ids = duplicateModules(selectedModuleIds);
        if (ids.length > 0) selectModules(ids);
        return;
      }
      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        selectedModuleIds.length > 0
      ) {
        e.preventDefault();
        deleteModules(selectedModuleIds);
        clearSelection();
        return;
      }
      if (e.key === 'Escape') {
        setCanvasTool('select');
        clearSelection();
        return;
      }
      if (
        plain && selectedModuleIds.length > 0 &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? activeBoard.gridSpacingMm : 1;
        const dx =
          e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy =
          e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const updates = activeBoard.modules
          .filter((m) => selectedModuleIds.includes(m.id) && m.visible && !m.locked)
          .map((m) => ({
            id: m.id,
            patch: {
              xMm: roundMm(m.xMm + dx, 1),
              yMm: roundMm(m.yMm + dy, 1),
            },
          }));
        if (updates.length > 0) updateModulesBatch(updates);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeBoard,
    selectedModuleIds,
    clipboard,
    saveNow,
    undo,
    redo,
    setClipboard,
    pasteModules,
    duplicateModules,
    deleteModules,
    groupModules,
    ungroupModules,
    reorderZIndex,
    selectModules,
    clearSelection,
    setCanvasTool,
    requestView,
    updateModulesBatch,
    toggleAllPanels,
    toggleLeftPanel,
    toggleRightPanel,
    togglePagesBar,
  ]);

  if (!currentProject || !activeBoard) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--surface-page)] text-xs text-[var(--text-muted)]">
        暂无打开的项目，请在项目中心新建或打开一个项目。
      </div>
    );
  }

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as
      | { type?: string; definition?: ModuleDefinition; asset?: Asset }
      | undefined;
    if (data?.type === 'catalog-module' && data.definition) {
      setDraggingItem({ kind: 'module', def: data.definition });
    } else if (data?.type === 'asset-item' && data.asset) {
      setDraggingItem({ kind: 'asset', asset: data.asset });
    }
  };

  const handleQuickImageSlotUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    const target = quickUploadSlotRef.current;
    e.target.value = '';
    if (!file || !target) return;
    const parsed = await readImageFileAsDataUrl(file);
    const asset = await addAsset({
      name: file.name,
      category: 'general',
      mimeType: parsed.mimeType,
      width: parsed.width,
      height: parsed.height,
      dataUrl: parsed.dataUrl,
    });
    if (asset) {
      updateModuleSlot(target.moduleId, target.slotId, { assetId: asset.id });
      selectModules([target.moduleId]);
      setActiveSlotId(target.slotId);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={(args) =>
        args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args)
      }
      onDragStart={handleDragStart}
      onDragEnd={() => setDraggingItem(null)}
      onDragCancel={() => setDraggingItem(null)}
    >
      <input
        ref={quickUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleQuickImageSlotUpload}
      />

      <div className="relative flex h-full flex-col overflow-hidden bg-[var(--surface-page)]">
        <WorkbenchToolbar
          board={activeBoard}
          onOpenAIPlanner={() => setAiPlannerOpen(true)}
          onOpenAILayout={() => setAiLayoutOpen(true)}
          onOpenAIStyle={() => setAiStyleOpen(true)}
          onOpenAIConfig={() => setAiConfigOpen(true)}
          onOpenSaveTemplate={() => setSaveTemplateOpen(true)}
        />

        {/* 3-Column Studio Architecture. Each side panel collapses to a thin
            rail so the canvas can take the full width (keys: [ ] \\ `).
            Below `md` the three columns cannot coexist, so they are replaced by
            a canvas-only layout plus a bottom sheet that swaps between them. */}
        <div className="relative flex min-h-0 flex-1 overflow-y-hidden">
          {/* Left Module + Asset + Layer Library — desktop */}
          {leftPanelOpen ? (
            <div className="hidden h-full w-[224px] shrink-0 md:block lg:w-[248px] xl:w-[264px]">
              <ModuleLibraryPanel
                board={activeBoard}
                onOpenShortcuts={() => setShortcutsOpen(true)}
                onCollapse={toggleLeftPanel}
              />
            </div>
          ) : (
            <div className="hidden md:block">
              <PanelRail
                side="left"
                label="模块库"
                onExpand={toggleLeftPanel}
              />
            </div>
          )}

          {/* Center Column: Canvas + Reference-style PageStrip */}
          <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <div className="min-h-0 flex-1">
              <BoardCanvas
                board={activeBoard}
                theme={currentProject.theme}
                assets={assets}
                canvasWrapperRef={canvasWrapperRef}
                onDoubleClickTextSlot={(moduleId, slotId) =>
                  setTextEditTarget({ moduleId, slotId })
                }
                onDoubleClickEmptyImageSlot={(moduleId, slotId) => {
                  quickUploadSlotRef.current = { moduleId, slotId };
                  quickUploadRef.current?.click();
                }}
              />
            </div>

            <SeriesPagesBar
              boards={currentProject.boards}
              activeBoardId={activeBoard.id}
              collapsed={!pagesBarOpen}
              onToggleCollapse={togglePagesBar}
            />
          </main>

          {/* Right Inspector + Real-time Output + QA — desktop */}
          {rightPanelOpen ? (
            <div className="hidden h-full w-[264px] shrink-0 md:block lg:w-[288px] xl:w-[308px]">
              <InspectorPanel
                project={currentProject}
                board={activeBoard}
                onOpenImageCrop={(moduleId, slot) =>
                  setCropTarget({ moduleId, slot })
                }
                onCollapse={toggleRightPanel}
              />
            </div>
          ) : (
            <div className="hidden md:block">
              <PanelRail
                side="right"
                label="属性"
                onExpand={toggleRightPanel}
              />
            </div>
          )}

          {/* Mobile: a bottom sheet that swaps between the two side panels.
              Canvas stays visible above it, so the user keeps context. The
              `bottom` offset clears the 44px panel switcher plus the 56px app
              tab bar underneath. */}
          {mobileSheet && (
            <div className="fixed inset-x-0 bottom-[100px] z-30 flex h-[58dvh] flex-col overflow-hidden rounded-t-[12px] border-t border-[var(--border-default)] bg-[var(--surface-panel)] shadow-lg md:hidden">
              <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border-default)] px-3">
                <div className="flex items-center gap-1">
                  {(
                    [
                      ['library', '模块库'],
                      ['inspector', '属性'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMobileSheet(id)}
                      className={`rounded-[6px] px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                        mobileSheet === id
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSheet(null)}
                  aria-label="关闭面板"
                  className="rounded-[6px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                {mobileSheet === 'library' ? (
                  <ModuleLibraryPanel
                    board={activeBoard}
                    onOpenShortcuts={() => setShortcutsOpen(true)}
                  />
                ) : (
                  <InspectorPanel
                    project={currentProject}
                    board={activeBoard}
                    onOpenImageCrop={(moduleId, slot) =>
                      setCropTarget({ moduleId, slot })
                    }
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mobile panel switcher. Sits above the app tab bar. */}
        <div className="flex h-11 shrink-0 items-center gap-2 border-t border-[var(--border-default)] bg-[var(--surface-raised)] px-3 md:hidden">
          <Button
            variant={mobileSheet === 'library' ? 'secondary' : 'ghost'}
            size="sm"
            className="flex-1"
            onClick={() =>
              setMobileSheet((cur) => (cur === 'library' ? null : 'library'))
            }
          >
            <Shapes className="h-4 w-4" />
            打开模块库
          </Button>
          <Button
            variant={mobileSheet === 'inspector' ? 'secondary' : 'ghost'}
            size="sm"
            className="flex-1"
            onClick={() =>
              setMobileSheet((cur) => (cur === 'inspector' ? null : 'inspector'))
            }
          >
            <SlidersHorizontal className="h-4 w-4" />
            打开属性
          </Button>
        </div>

        {/* Drag Overlay Chip */}
        <DragOverlay dropAnimation={null}>
          {draggingItem?.kind === 'module' ? (
            <div className="flex items-center gap-2 rounded-[6px] border border-[var(--accent)] bg-[var(--surface-raised)] px-3 py-2 text-xs font-semibold text-[var(--accent-text)] shadow-lg">
              <span>{draggingItem.def.name}</span>
              <span className="text-[12px] font-normal text-[var(--text-muted)]">
                {draggingItem.def.defaultWidthMm}×
                {draggingItem.def.defaultHeightMm}mm
              </span>
            </div>
          ) : draggingItem?.kind === 'asset' ? (
            <div className="flex items-center gap-2 rounded-[6px] border border-[var(--accent)] bg-[var(--surface-raised)] p-1.5 pr-3 text-xs font-medium text-[var(--text-primary)] shadow-lg">
              <img
                src={draggingItem.asset.dataUrl}
                alt={draggingItem.asset.name}
                className="h-8 w-8 rounded object-contain"
              />
              <span className="max-w-[140px] truncate">
                {draggingItem.asset.name}
              </span>
            </div>
          ) : null}
        </DragOverlay>

        {/* Modals */}
        <AIPlannerModal open={aiPlannerOpen} onOpenChange={setAiPlannerOpen} />
        <AIAutoLayoutModal
          open={aiLayoutOpen}
          onOpenChange={setAiLayoutOpen}
          board={activeBoard}
        />
        <AIStyleAnalyzerModal
          open={aiStyleOpen}
          onOpenChange={setAiStyleOpen}
        />
        <AIConfigModal open={aiConfigOpen} onOpenChange={setAiConfigOpen} />
        <SaveTemplateModal
          open={saveTemplateOpen}
          onOpenChange={setSaveTemplateOpen}
          defaultName={`${activeBoard.title} 模板`}
        />
        <ImageCropModal
          target={cropTarget}
          onClose={() => setCropTarget(null)}
        />
        <QuickTextEditModal
          target={textEditTarget}
          board={activeBoard}
          onClose={() => setTextEditTarget(null)}
        />
        <ShortcutsModal
          open={shortcutsOpen}
          onOpenChange={setShortcutsOpen}
        />
      </div>
    </DndContext>
  );
}
