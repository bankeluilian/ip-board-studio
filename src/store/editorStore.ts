import { create } from 'zustand';
import type { SnapGuide, SpacingGuide } from '@/engine/snap';
import type { ModuleInstance, ModuleStyle } from '@/schemas/module';

export type AppRoute = 'home' | 'projects' | 'templates' | 'workbench' | 'export';

interface EditorStoreState {
  activeRoute: AppRoute;
  selectedModuleIds: string[];
  activeSlotId: string | null;
  zoom: number;
  panX: number;
  panY: number;
  showRulers: boolean;
  snapGuides: SnapGuide[];
  spacingGuides: SpacingGuide[];
  clipboard: ModuleInstance[];
  styleClipboard: ModuleStyle | null;
  isPanningMode: boolean;
  fitVersion: number;
  /** Bumped whenever a web font finishes loading, so the canvas redraws. */
  fontEpoch: number;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  pagesBarOpen: boolean;

  setRoute: (route: AppRoute) => void;
  selectModules: (ids: string[]) => void;
  toggleModuleSelection: (id: string) => void;
  clearSelection: () => void;
  setActiveSlotId: (slotId: string | null) => void;
  setZoom: (zoom: number) => void;
  setPan: (x: number, y: number) => void;
  setShowRulers: (show: boolean) => void;
  setGuides: (guides: SnapGuide[], spacingGuides: SpacingGuide[]) => void;
  clearGuides: () => void;
  setClipboard: (modules: ModuleInstance[]) => void;
  setStyleClipboard: (style: ModuleStyle | null) => void;
  setPanningMode: (enabled: boolean) => void;
  requestFit: () => void;
  bumpFontEpoch: () => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  togglePagesBar: () => void;
  /** Collapse or expand everything at once — the "focus on the canvas" key. */
  toggleAllPanels: () => void;
}

export const useEditorStore = create<EditorStoreState>((set) => ({
  activeRoute: 'home',
  selectedModuleIds: [],
  activeSlotId: null,
  zoom: 0.48,
  panX: 0,
  panY: 0,
  showRulers: true,
  snapGuides: [],
  spacingGuides: [],
  clipboard: [],
  styleClipboard: null,
  isPanningMode: false,
  fitVersion: 0,
  fontEpoch: 0,
  leftPanelOpen: true,
  rightPanelOpen: true,
  pagesBarOpen: true,

  setRoute: (route) => set({ activeRoute: route }),
  selectModules: (ids) =>
    set((state) => ({
      selectedModuleIds: ids,
      activeSlotId: ids.length === 1 ? state.activeSlotId : null,
    })),
  toggleModuleSelection: (id) =>
    set((state) => {
      const exists = state.selectedModuleIds.includes(id);
      const next = exists
        ? state.selectedModuleIds.filter((x) => x !== id)
        : [...state.selectedModuleIds, id];
      return {
        selectedModuleIds: next,
        activeSlotId: next.length === 1 ? state.activeSlotId : null,
      };
    }),
  clearSelection: () => set({ selectedModuleIds: [], activeSlotId: null }),
  setActiveSlotId: (slotId) => set({ activeSlotId: slotId }),
  setZoom: (zoom) =>
    set({ zoom: Math.min(2.5, Math.max(0.15, Number(zoom.toFixed(2)))) }),
  setPan: (panX, panY) => set({ panX, panY }),
  setShowRulers: (showRulers) => set({ showRulers }),
  setGuides: (snapGuides, spacingGuides) => set({ snapGuides, spacingGuides }),
  clearGuides: () => set({ snapGuides: [], spacingGuides: [] }),
  setClipboard: (clipboard) => set({ clipboard }),
  setStyleClipboard: (styleClipboard) => set({ styleClipboard }),
  setPanningMode: (isPanningMode) => set({ isPanningMode }),
  requestFit: () => set((state) => ({ fitVersion: state.fitVersion + 1 })),
  bumpFontEpoch: () => set((state) => ({ fontEpoch: state.fontEpoch + 1 })),
  toggleLeftPanel: () =>
    set((state) => ({ leftPanelOpen: !state.leftPanelOpen })),
  toggleRightPanel: () =>
    set((state) => ({ rightPanelOpen: !state.rightPanelOpen })),
  togglePagesBar: () =>
    set((state) => ({ pagesBarOpen: !state.pagesBarOpen })),
  toggleAllPanels: () =>
    set((state) => {
      const anyOpen =
        state.leftPanelOpen || state.rightPanelOpen || state.pagesBarOpen;
      return {
        leftPanelOpen: !anyOpen,
        rightPanelOpen: !anyOpen,
        pagesBarOpen: !anyOpen,
      };
    }),
}));
