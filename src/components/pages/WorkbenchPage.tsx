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
import { ModuleLibraryPanel } from '@/components/library/ModuleLibraryPanel';
import { SeriesPagesBar } from '@/components/pages-bar/SeriesPagesBar';
import { WorkbenchToolbar } from '@/components/toolbar/WorkbenchToolbar';
import type { ImageSlot, ModuleDefinition } from '@/schemas/module';
import type { Asset } from '@/schemas/project';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';
import { readImageFileAsDataUrl } from '@/utils/image';
import { roundMm } from '@/utils/units';

export function WorkbenchPage() {
  const currentProject = useProjectStore((s) => s.currentProject);
  const assets = useProjectStore((s) => s.assets);
  const updateModulesBatch = useProjectStore((s) => s.updateModulesBatch);
  const updateModuleSlot = useProjectStore((s) => s.updateModuleSlot);
  const addAsset = useProjectStore((s) => s.addAsset);
  const duplicateModules = useProjectStore((s) => s.duplicateModules);
  const pasteModules = useProjectStore((s) => s.pasteModules);
  const deleteModules = useProjectStore((s) => s.deleteModules);
  const saveNow = useProjectStore((s) => s.saveNow);
  const undo = useProjectStore((s) => s.undo);
  const redo = useProjectStore((s) => s.redo);

  const selectedModuleIds = useEditorStore((s) => s.selectedModuleIds);
  const selectModules = useEditorStore((s) => s.selectModules);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const setActiveSlotId = useEditorStore((s) => s.setActiveSlotId);
  const clipboard = useEditorStore((s) => s.clipboard);
  const setClipboard = useEditorStore((s) => s.setClipboard);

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
      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const meta = e.ctrlKey || e.metaKey;
      if (meta && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveNow();
        return;
      }

      if (isEditingInput) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (meta && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (meta && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (meta && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        selectModules(activeBoard.modules.map((m) => m.id));
        return;
      }
      if (meta && e.key.toLowerCase() === 'c' && selectedModuleIds.length > 0) {
        e.preventDefault();
        const mods = activeBoard.modules.filter((m) =>
          selectedModuleIds.includes(m.id),
        );
        setClipboard(mods);
        return;
      }
      if (meta && e.key.toLowerCase() === 'v' && clipboard.length > 0) {
        e.preventDefault();
        const ids = pasteModules(clipboard);
        if (ids.length > 0) selectModules(ids);
        return;
      }
      if (meta && e.key.toLowerCase() === 'd' && selectedModuleIds.length > 0) {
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
        clearSelection();
        return;
      }
      if (
        selectedModuleIds.length > 0 &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 4 : 1;
        const dx =
          e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy =
          e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const updates = activeBoard.modules
          .filter((m) => selectedModuleIds.includes(m.id) && !m.locked)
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
    selectModules,
    clearSelection,
    updateModulesBatch,
  ]);

  if (!currentProject || !activeBoard) {
    return (
      <div className="flex h-full items-center justify-center bg-[#f7f7f3] text-xs text-[#6d7169]">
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

      <div className="relative flex h-full flex-col overflow-hidden bg-[#f7f7f3]">
        <WorkbenchToolbar
          board={activeBoard}
          onOpenAIPlanner={() => setAiPlannerOpen(true)}
          onOpenAILayout={() => setAiLayoutOpen(true)}
          onOpenAIStyle={() => setAiStyleOpen(true)}
          onOpenAIConfig={() => setAiConfigOpen(true)}
          onOpenSaveTemplate={() => setSaveTemplateOpen(true)}
        />

        {/* Fixed 3-Column Studio Architecture (always pinned, never collapses) */}
        <div className="relative flex min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
          {/* Fixed Left Module + Asset + Layer Library */}
          <div className="h-full w-[224px] shrink-0 lg:w-[248px] xl:w-[264px]">
            <ModuleLibraryPanel
              board={activeBoard}
              onOpenShortcuts={() => setShortcutsOpen(true)}
            />
          </div>

          {/* Fixed Center Column: Canvas + Reference-style PageStrip */}
          <main className="flex min-w-[320px] flex-1 flex-col overflow-hidden">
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
            />
          </main>

          {/* Fixed Right Inspector + Real-time Output + QA */}
          <div className="h-full w-[264px] shrink-0 lg:w-[288px] xl:w-[308px]">
            <InspectorPanel
              project={currentProject}
              board={activeBoard}
              onOpenImageCrop={(moduleId, slot) =>
                setCropTarget({ moduleId, slot })
              }
            />
          </div>
        </div>

        {/* Drag Overlay Chip */}
        <DragOverlay dropAnimation={null}>
          {draggingItem?.kind === 'module' ? (
            <div className="flex items-center gap-2 rounded-[6px] border border-[#c85f34] bg-[#fffbf4] px-3 py-2 text-xs font-semibold text-[#a34c32] shadow-lg">
              <span>{draggingItem.def.name}</span>
              <span className="text-[10px] font-normal text-[#77796e]">
                {draggingItem.def.defaultWidthMm}×
                {draggingItem.def.defaultHeightMm}mm
              </span>
            </div>
          ) : draggingItem?.kind === 'asset' ? (
            <div className="flex items-center gap-2 rounded-[6px] border border-[#c85f34] bg-[#fffbf4] p-1.5 pr-3 text-xs font-medium text-[#252923] shadow-lg">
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
