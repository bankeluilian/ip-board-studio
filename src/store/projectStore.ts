import { create } from 'zustand';
import {
  alignModules,
  distributeModules,
  reorderModuleZIndex,
  type AlignmentTarget,
  type DistributionOptions,
} from '@/engine/canvas';
import { clampRectToBoard, findNonOverlappingSpot } from '@/engine/collision';
import { createGenerationDraft, type GenerationProjectOptions } from '@/engine/generation';
import {
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryState,
} from '@/engine/history';
import { getModuleDefinition, instantiateModule } from '@/modules';
import {
  createBlankBoard,
  createEmptyProject,
  createProjectFromTemplate,
  createSampleSeriesProject,
} from '@/modules/presets/samples';
import {
  applyThemeToBoard,
  BUILTIN_TEMPLATES,
  cloneModulesWithNewIds,
} from '@/modules/presets/templates';
import type { Board } from '@/schemas/board';
import type { ModuleInstance, ModuleSlot } from '@/schemas/module';
import type {
  Asset,
  AssetCategory,
  IPProfile,
  Project,
  Template,
  Theme,
} from '@/schemas/project';
import {
  deleteCustomTemplate,
  deleteStoredAsset,
  deleteStoredProject,
  duplicateStoredProject,
  ensureSeededDatabase,
  listCustomTemplates,
  listProjectAssets,
  saveCustomTemplate,
  saveStoredAsset,
  saveStoredProject,
  updateStoredAsset,
} from '@/services/storage';
import { registerAssetsInCache } from '@/utils/assetResolver';
import type { AlignDirection, DistributeAxis } from '@/utils/geometry';
import { createId } from '@/utils/id';
import { analyzeImagePaletteAndWhitespace } from '@/utils/image';
import { BOARD_SIZE_PRESETS, type BoardSizePreset } from '@/utils/units';

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

interface ProjectSnapshot {
  boards: Board[];
  activeBoardId: string;
  theme: Theme;
  ipProfile: IPProfile;
  masterAssetId?: string;
}

interface MutationOptions {
  recordHistory?: boolean;
  debounceHistoryMs?: number;
  projectId?: string;
}

interface PendingProjectSave {
  snapshot: Project;
  timer: ReturnType<typeof setTimeout> | null;
  writing: Promise<boolean> | null;
}

interface ProjectStoreState {
  initialized: boolean;
  projects: Project[];
  currentProject: Project | null;
  assets: Asset[];
  customTemplates: Template[];
  history: HistoryState<ProjectSnapshot> | null;
  saveStatus: SaveStatus;
  lastSavedAt: number | null;
  saveError: string | null;
  hasUnsavedChanges: boolean;

  initialize: () => Promise<void>;
  openProject: (projectId: string) => Promise<Project | null>;
  createNewProject: (
    name: string,
    themePrompt?: string,
    sizePreset?: BoardSizePreset,
  ) => Promise<Project | null>;
  createFromTemplate: (template: Template, projectName?: string) => Promise<Project | null>;
  createGenerationProject: (options: GenerationProjectOptions) => Promise<Project | null>;
  importProjectBundle: (project: Project, assets: Asset[]) => Promise<Project | null>;
  createSampleProject: () => Promise<Project | null>;
  renameProject: (projectId: string, name: string) => Promise<boolean>;
  deleteProject: (projectId: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<Project | null>;
  updateProjectMeta: (patch: Partial<Pick<Project, 'name' | 'themePrompt' | 'description'>>) => void;
  updateIpProfile: (patch: Partial<IPProfile>, syncToBoards?: boolean) => void;

  // Board management
  setActiveBoard: (boardId: string) => void;
  addBoard: (options?: { title?: string; role?: string }) => Board | null;
  duplicateBoard: (boardId: string) => Board | null;
  deleteBoard: (boardId: string) => void;
  renameBoard: (boardId: string, title: string, role?: string) => void;
  reorderBoards: (orderedIds: string[]) => void;
  replaceProjectBoards: (boards: Board[], activeBoardId?: string) => void;
  updateBoardSettings: (patch: Partial<Board>, debounceHistory?: boolean) => void;
  updateBoardGenerationInputs: (
    projectId: string,
    boardId: string,
    patch: Partial<Pick<Board, 'layoutReferenceAssetId' | 'generationCopy'>>,
  ) => void;
  updateBoardSize: (preset: BoardSizePreset, customW?: number, customH?: number) => void;

  // Theme management
  updateTheme: (patch: Partial<Theme>, applyToAllBoards?: boolean, debounceHistory?: boolean) => void;
  applyThemeToAllBoards: (theme?: Theme) => void;

  // Module mutations
  addModuleFromDefinition: (
    definitionId: string,
    xMm?: number,
    yMm?: number,
  ) => ModuleInstance | null;
  addModulesBatch: (definitionIds: string[]) => ModuleInstance[];
  updateModule: (
    moduleId: string,
    patch: Partial<ModuleInstance>,
    opts?: MutationOptions,
  ) => void;
  updateModulesBatch: (updates: Array<{ id: string; patch: Partial<ModuleInstance> }>) => void;
  updateModuleSlot: (
    moduleId: string,
    slotId: string,
    patch: Partial<ModuleSlot>,
    opts?: MutationOptions,
  ) => void;
  replaceBoardModules: (modules: ModuleInstance[]) => void;
  deleteModules: (ids: string[]) => void;
  duplicateModules: (ids: string[]) => string[];
  pasteModules: (modules: ModuleInstance[]) => string[];
  toggleLockModules: (ids: string[]) => void;
  groupModules: (ids: string[]) => void;
  ungroupModules: (ids: string[]) => void;
  alignSelected: (ids: string[], direction: AlignDirection, target?: AlignmentTarget) => void;
  distributeSelected: (ids: string[], axis: DistributeAxis, options?: DistributionOptions) => void;
  reorderZIndex: (ids: string[], action: 'front' | 'back' | 'forward' | 'backward') => void;
  applyTemplateToActiveBoard: (template: Template) => void;

  // Assets & Master Lock
  addAsset: (
    asset: Omit<Asset, 'id' | 'projectId' | 'createdAt' | 'isMasterLocked' | 'category'> & {
      category?: AssetCategory;
      isMasterLocked?: boolean;
    },
  ) => Promise<Asset | null>;
  updateAssetTag: (assetId: string, category: AssetCategory) => Promise<void>;
  setMasterAsset: (assetId: string | undefined) => Promise<void>;
  extractPaletteFromMaster: (assetId: string) => Promise<void>;
  removeAsset: (assetId: string) => Promise<void>;

  // Custom Templates
  saveCurrentBoardAsTemplate: (
    name: string,
    category: Template['category'],
    description: string,
  ) => Promise<Template | null>;
  removeCustomTemplate: (id: string) => Promise<void>;

  // History & persistence
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  saveNow: () => Promise<void>;
}

let historyCoalesceTimer: ReturnType<typeof setTimeout> | null = null;
let initPromise: Promise<void> | null = null;

function takeSnapshot(project: Project): ProjectSnapshot {
  return {
    boards: structuredClone(project.boards),
    activeBoardId: project.activeBoardId,
    theme: structuredClone(project.theme),
    ipProfile: structuredClone(project.ipProfile),
    masterAssetId: project.masterAssetId,
  };
}

function getActiveBoardFromProject(project: Project | null): Board | null {
  if (!project) return null;
  return project.boards.find((b) => b.id === project.activeBoardId) ?? project.boards[0] ?? null;
}

export const useProjectStore = create<ProjectStoreState>((set, get) => {
  const pendingSaves = new Map<string, PendingProjectSave>();
  const deletingProjects = new Set<string>();
  let activationRequest = 0;

  const clearSaveTimer = (pending: PendingProjectSave) => {
    if (pending.timer !== null) clearTimeout(pending.timer);
    pending.timer = null;
  };

  const flushProjectSave = (projectId: string): Promise<boolean> => {
    const pending = pendingSaves.get(projectId);
    if (!pending) return Promise.resolve(true);
    clearSaveTimer(pending);
    if (pending.writing) return pending.writing;

    pending.writing = Promise.resolve().then(async () => {
      // One writer per project prevents an older snapshot overwriting a newer one.
      while (pendingSaves.get(projectId) === pending) {
        clearSaveTimer(pending);
        const snapshot = pending.snapshot;
        if (get().currentProject?.id === projectId) {
          set({ saveStatus: 'saving', saveError: null });
        }

        try {
          const saved = await saveStoredProject(snapshot);
          if (pendingSaves.get(projectId) !== pending || pending.snapshot !== snapshot) continue;

          pendingSaves.delete(projectId);
          set((state) => ({
            projects: state.projects.map((project) => project === snapshot ? saved : project),
            hasUnsavedChanges: pendingSaves.size > 0,
            ...(state.currentProject === snapshot
              ? { currentProject: saved, saveStatus: 'saved', saveError: null, lastSavedAt: saved.updatedAt }
              : {}),
          }));
          return true;
        } catch (error) {
          if (pendingSaves.get(projectId) !== pending || pending.snapshot !== snapshot) continue;

          if (get().currentProject?.id === projectId) {
            set({
              saveStatus: 'error',
              saveError: error instanceof Error ? error.message : '自动保存失败',
            });
          }
          return false;
        }
      }

      return false;
    }).finally(() => {
      pending.writing = null;
    });

    return pending.writing;
  };

  const scheduleAutoSave = (snapshot: Project) => {
    if (deletingProjects.has(snapshot.id)) return;
    const pending = pendingSaves.get(snapshot.id) ?? { snapshot, timer: null, writing: null };
    clearSaveTimer(pending);
    pending.snapshot = snapshot;
    pendingSaves.set(snapshot.id, pending);
    set((state) => ({
      hasUnsavedChanges: true,
      ...(state.currentProject?.id === snapshot.id
        ? { saveStatus: 'dirty', saveError: null }
        : {}),
    }));
    pending.timer = setTimeout(() => {
      void flushProjectSave(snapshot.id);
    }, 800);
  };

  const clearHistoryTimer = () => {
    if (historyCoalesceTimer !== null) clearTimeout(historyCoalesceTimer);
    historyCoalesceTimer = null;
  };

  const activateProject = async (projectId: string, assets: Asset[], request: number) => {
    while (request === activationRequest) {
      const currentId = get().currentProject?.id;
      const pendingId = currentId && pendingSaves.has(currentId)
        ? currentId
        : pendingSaves.has(projectId) ? projectId : null;
      if (pendingId) {
        if (!await flushProjectSave(pendingId)) return null;
        continue;
      }

      const project = get().projects.find((item) => item.id === projectId);
      if (!project || deletingProjects.has(projectId)) return null;
      clearHistoryTimer();
      registerAssetsInCache(assets);
      set({
        currentProject: project,
        assets,
        history: createHistory(takeSnapshot(project)),
        saveStatus: 'saved',
        saveError: null,
        lastSavedAt: project.updatedAt,
      });
      return project;
    }

    return null;
  };

  const addProjectAndActivate = (project: Project, assets: Asset[], request: number) => {
    set((state) => ({
      projects: [project, ...state.projects.filter((item) => item.id !== project.id)],
    }));
    return activateProject(project.id, assets, request);
  };

  const createAndOpenProject = async (makeDraft: () => { project: Project; assets?: Asset[] }) => {
    const request = ++activationRequest;
    const currentId = get().currentProject?.id;
    if (currentId && !await flushProjectSave(currentId)) return null;
    if (request !== activationRequest) return null;
    const { project, assets = [] } = makeDraft();
    const saved = await saveStoredProject(project, assets);
    return addProjectAndActivate(saved, assets, request);
  };

  const commitProjectMutation = (
    mutator: (project: Project) => Project,
    opts: MutationOptions = {},
  ) => {
    const { currentProject, projects, history } = get();
    const project = opts.projectId
      ? projects.find((item) => item.id === opts.projectId)
      : currentProject;
    if (!project || deletingProjects.has(project.id)) return;

    const changed = mutator(project);
    if (changed === project) return;
    const updated = { ...changed, updatedAt: Date.now() };
    const nextProjects = projects.map((item) => (item.id === updated.id ? updated : item));

    if (currentProject?.id !== project.id) {
      set({ projects: nextProjects });
    } else if (opts.recordHistory === false || !history) {
      set({ currentProject: updated, projects: nextProjects });
    } else if (opts.debounceHistoryMs) {
      set({ currentProject: updated, projects: nextProjects });
      clearHistoryTimer();
      historyCoalesceTimer = setTimeout(() => {
        const latest = get().currentProject;
        const latestHistory = get().history;
        if (latest?.id === updated.id && latestHistory) {
          set({ history: pushHistory(latestHistory, takeSnapshot(latest)) });
        }
        historyCoalesceTimer = null;
      }, opts.debounceHistoryMs);
    } else {
      clearHistoryTimer();
      set({
        currentProject: updated,
        projects: nextProjects,
        history: pushHistory(history, takeSnapshot(updated)),
      });
    }

    scheduleAutoSave(updated);
  };

  const mutateActiveBoard = (
    mutator: (board: Board, project: Project) => Board,
    opts: MutationOptions = {},
  ) => {
    commitProjectMutation((project) => {
      const board = getActiveBoardFromProject(project);
      if (!board) return project;
      const nextBoard = mutator(board, project);
      if (nextBoard === board) return project;
      return {
        ...project,
        boards: project.boards.map((b) => (b.id === board.id ? nextBoard : b)),
      };
    }, opts);
  };

  return {
    initialized: false,
    projects: [],
    currentProject: null,
    assets: [],
    customTemplates: [],
    history: null,
    saveStatus: 'idle',
    lastSavedAt: null,
    saveError: null,
    hasUnsavedChanges: false,

    initialize: async () => {
      if (get().initialized) return;
      if (initPromise) return initPromise;
      initPromise = (async () => {
        const [projects, customTemplates] = await Promise.all([
          ensureSeededDatabase(),
          listCustomTemplates(),
        ]);
        const first = projects[0] ?? null;
        const assets = first ? await listProjectAssets(first.id) : [];
        registerAssetsInCache(assets);
        set({
          initialized: true,
          projects,
          currentProject: first,
          assets,
          customTemplates,
          history: first ? createHistory(takeSnapshot(first)) : null,
          saveStatus: first ? 'saved' : 'idle',
          lastSavedAt: first?.updatedAt ?? null,
        });
      })();
      try {
        await initPromise;
      } finally {
        initPromise = null;
      }
    },

    openProject: async (projectId) => {
      if (!get().projects.some((project) => project.id === projectId)) return null;
      const request = ++activationRequest;
      if (pendingSaves.has(projectId) && !await flushProjectSave(projectId)) return null;
      const assets = await listProjectAssets(projectId);
      return activateProject(projectId, assets, request);
    },

    createNewProject: (name, themePrompt, sizePreset = 'A3_PORTRAIT') =>
      createAndOpenProject(() => ({ project: createEmptyProject(name, themePrompt, sizePreset) })),

    createFromTemplate: (template, projectName) =>
      createAndOpenProject(() => ({ project: createProjectFromTemplate(template, projectName) })),

    createGenerationProject: (options) =>
      createAndOpenProject(() => createGenerationDraft(options)),

    importProjectBundle: (project, assets) =>
      addProjectAndActivate(project, assets, ++activationRequest),

    createSampleProject: () => createAndOpenProject(() => {
      const sample = createSampleSeriesProject(createId('proj'));
      return { project: { ...sample, name: `${sample.name}（副本）`, createdAt: Date.now() } };
    }),

    renameProject: async (projectId, name) => {
      const clean = name.trim();
      if (!clean) return false;
      commitProjectMutation((project) => ({ ...project, name: clean }), {
        projectId,
        recordHistory: false,
      });
      return flushProjectSave(projectId);
    },

    deleteProject: async (projectId) => {
      if (deletingProjects.has(projectId)) return;
      deletingProjects.add(projectId);

      const pending = pendingSaves.get(projectId);
      if (pending) {
        clearSaveTimer(pending);
        pendingSaves.delete(projectId);
      }

      try {
        await pending?.writing;
        await deleteStoredProject(projectId);
      } catch (error) {
        deletingProjects.delete(projectId);
        if (pending) scheduleAutoSave(pending.snapshot);
        throw error;
      }
      deletingProjects.delete(projectId);

      const remaining = get().projects.filter((project) => project.id !== projectId);
      if (get().currentProject?.id !== projectId) {
        set({ projects: remaining, hasUnsavedChanges: pendingSaves.size > 0 });
        return;
      }

      clearHistoryTimer();
      set({
        projects: remaining,
        currentProject: null,
        assets: [],
        history: null,
        saveStatus: 'idle',
        saveError: null,
        lastSavedAt: null,
        hasUnsavedChanges: pendingSaves.size > 0,
      });
      if (remaining[0]) await get().openProject(remaining[0].id);
    },

    duplicateProject: async (projectId) => {
      const target = get().projects.find((p) => p.id === projectId);
      if (!target) return null;
      const copy = await duplicateStoredProject(target);
      set((state) => ({
        projects: [copy, ...state.projects],
      }));
      return copy;
    },

    updateProjectMeta: (patch) => {
      commitProjectMutation((p) => ({ ...p, ...patch }), { recordHistory: false });
    },

    updateIpProfile: (patch, syncToBoards = false) => {
      commitProjectMutation((project) => {
        const nextProfile = { ...project.ipProfile, ...patch };
        if (!syncToBoards) {
          return { ...project, ipProfile: nextProfile };
        }
        return {
          ...project,
          ipProfile: nextProfile,
          boards: project.boards.map((board) => ({
            ...board,
            modules: board.modules.map((mod) => {
              if (mod.definitionId === 'profile_name') {
                return {
                  ...mod,
                  slots: mod.slots.map((s) =>
                    s.type === 'text' ? { ...s, text: nextProfile.characterName } : s,
                  ),
                };
              }
              if (mod.definitionId === 'profile_en_name') {
                return {
                  ...mod,
                  slots: mod.slots.map((s) =>
                    s.type === 'text' ? { ...s, text: nextProfile.englishName } : s,
                  ),
                };
              }
              if (mod.definitionId === 'profile_card') {
                return {
                  ...mod,
                  slots: mod.slots.map((s, idx) =>
                    s.type === 'text' && idx === 0
                      ? { ...s, text: `${nextProfile.characterName} · ${nextProfile.englishName}` }
                      : s.type === 'text' && idx === 1
                        ? { ...s, text: nextProfile.identity }
                        : s,
                  ),
                };
              }
              return mod;
            }),
          })),
        };
      });
    },

    setActiveBoard: (boardId) => {
      commitProjectMutation(
        (p) =>
          p.boards.some((b) => b.id === boardId)
            ? { ...p, activeBoardId: boardId }
            : p,
        { recordHistory: false },
      );
    },

    addBoard: (options) => {
      const current = get().currentProject;
      if (!current) return null;
      const active = getActiveBoardFromProject(current);
      const created = createBlankBoard(
        current.id,
        current.boards.length,
        current.theme,
        {
          title: options?.title ?? `0${current.boards.length + 1} · 扩展展板`,
          role: options?.role ?? 'IP 专题展板',
          sizePreset: active?.sizePreset ?? 'A3_PORTRAIT',
          widthMm: active?.widthMm,
          heightMm: active?.heightMm,
        },
      );
      commitProjectMutation((p) => ({
        ...p,
        boards: [...p.boards, created],
        activeBoardId: created.id,
      }));
      return created;
    },

    duplicateBoard: (boardId) => {
      const current = get().currentProject;
      if (!current) return null;
      const src = current.boards.find((b) => b.id === boardId);
      if (!src) return null;
      const copy: Board = {
        ...structuredClone(src),
        id: createId('board'),
        order: current.boards.length,
        title: `${src.title}（副本）`,
        modules: cloneModulesWithNewIds(src.modules),
      };
      commitProjectMutation((p) => ({
        ...p,
        boards: [...p.boards, copy],
        activeBoardId: copy.id,
      }));
      return copy;
    },

    deleteBoard: (boardId) => {
      const current = get().currentProject;
      if (!current || current.boards.length <= 1) return;
      const remaining = current.boards
        .filter((b) => b.id !== boardId)
        .map((b, idx) => ({ ...b, order: idx }));
      const nextActive =
        current.activeBoardId === boardId
          ? remaining[0].id
          : current.activeBoardId;
      commitProjectMutation((p) => ({
        ...p,
        boards: remaining,
        activeBoardId: nextActive,
      }));
    },

    renameBoard: (boardId, title, role) => {
      const clean = title.trim();
      if (!clean) return;
      commitProjectMutation((p) => ({
        ...p,
        boards: p.boards.map((b) =>
          b.id === boardId
            ? { ...b, title: clean, role: role !== undefined ? role : b.role }
            : b,
        ),
      }));
    },

    reorderBoards: (orderedIds) => {
      commitProjectMutation((p) => {
        const map = new Map(p.boards.map((b) => [b.id, b]));
        const reordered = orderedIds
          .map((id) => map.get(id))
          .filter((b): b is Board => Boolean(b))
          .map((b, idx) => ({ ...b, order: idx }));
        return reordered.length === p.boards.length
          ? { ...p, boards: reordered }
          : p;
      });
    },

    replaceProjectBoards: (boards, activeBoardId) => {
      if (boards.length === 0) return;
      commitProjectMutation((p) => ({
        ...p,
        boards,
        activeBoardId: activeBoardId ?? boards[0].id,
      }));
    },

    updateBoardSettings: (patch, debounceHistory = false) => {
      mutateActiveBoard(
        (board) => ({ ...board, ...patch }),
        debounceHistory ? { debounceHistoryMs: 400 } : undefined,
      );
    },

    updateBoardGenerationInputs: (projectId, boardId, patch) => {
      commitProjectMutation((project) => {
        const board = project.boards.find((b) => b.id === boardId);
        if (!board) return project;
        return {
          ...project,
          boards: project.boards.map((b) => b === board ? { ...b, ...patch } : b),
        };
      }, { projectId });
    },

    updateBoardSize: (preset, customW, customH) => {
      const spec = BOARD_SIZE_PRESETS[preset];
      const widthMm = preset === 'CUSTOM' && customW ? customW : spec.widthMm;
      const heightMm = preset === 'CUSTOM' && customH ? customH : spec.heightMm;
      mutateActiveBoard((board) => ({
        ...board,
        sizePreset: preset,
        widthMm,
        heightMm,
      }));
    },

    updateTheme: (patch, applyToAllBoards = false, debounceHistory = false) => {
      commitProjectMutation(
        (project) => {
          const nextTheme = { ...project.theme, ...patch };
          if (!applyToAllBoards) {
            const active = getActiveBoardFromProject(project);
            return {
              ...project,
              theme: nextTheme,
              boards: project.boards.map((b) =>
                b.id === active?.id ? applyThemeToBoard(b, nextTheme) : b,
              ),
            };
          }
          return {
            ...project,
            theme: nextTheme,
            boards: project.boards.map((b) => applyThemeToBoard(b, nextTheme)),
          };
        },
        debounceHistory ? { debounceHistoryMs: 400 } : undefined,
      );
    },

    applyThemeToAllBoards: (overrideTheme) => {
      commitProjectMutation((project) => {
        const theme = overrideTheme ?? project.theme;
        return {
          ...project,
          theme,
          boards: project.boards.map((b) => applyThemeToBoard(b, theme)),
        };
      });
    },

    addModuleFromDefinition: (definitionId, xMm, yMm) => {
      const project = get().currentProject;
      const board = getActiveBoardFromProject(project);
      const def = getModuleDefinition(definitionId);
      if (!project || !board || !def) return null;

      let posX = xMm;
      let posY = yMm;
      if (posX === undefined || posY === undefined) {
        const spot = findNonOverlappingSpot(
          { widthMm: def.defaultWidthMm, heightMm: def.defaultHeightMm },
          board.modules,
          board.widthMm,
          board.heightMm,
          board.safeMarginMm,
          4,
        );
        posX = spot.xMm;
        posY = Math.max(
          board.showBoardHeader ? board.safeMarginMm + 18 : board.safeMarginMm,
          spot.yMm,
        );
      }

      const clamped = clampRectToBoard(
        {
          xMm: posX,
          yMm: posY,
          widthMm: def.defaultWidthMm,
          heightMm: def.defaultHeightMm,
        },
        board.widthMm,
        board.heightMm,
        0,
      );

      const maxZ = board.modules.reduce((acc, m) => Math.max(acc, m.zIndex), -1);
      const instance = instantiateModule(
        def,
        clamped.xMm,
        clamped.yMm,
        project.theme,
        maxZ + 1,
        {
          widthMm: clamped.widthMm,
          heightMm: clamped.heightMm,
        },
      );

      mutateActiveBoard((b) => ({
        ...b,
        modules: [...b.modules, instance],
      }));
      return instance;
    },

    addModulesBatch: (definitionIds) => {
      const project = get().currentProject;
      const board = getActiveBoardFromProject(project);
      if (!project || !board) return [];

      const created: ModuleInstance[] = [];
      const currentObstacles = [...board.modules];
      let z = board.modules.reduce((acc, m) => Math.max(acc, m.zIndex), -1) + 1;

      for (const defId of definitionIds) {
        const def = getModuleDefinition(defId);
        if (!def) continue;
        const spot = findNonOverlappingSpot(
          { widthMm: def.defaultWidthMm, heightMm: def.defaultHeightMm },
          currentObstacles,
          board.widthMm,
          board.heightMm,
          board.safeMarginMm,
          4,
        );
        const inst = instantiateModule(
          def,
          spot.xMm,
          Math.max(
            board.showBoardHeader ? board.safeMarginMm + 18 : board.safeMarginMm,
            spot.yMm,
          ),
          project.theme,
          z++,
        );
        created.push(inst);
        currentObstacles.push(inst);
      }

      if (created.length > 0) {
        mutateActiveBoard((b) => ({
          ...b,
          modules: [...b.modules, ...created],
        }));
      }
      return created;
    },

    updateModule: (moduleId, patch, opts) => {
      mutateActiveBoard(
        (board) => ({
          ...board,
          modules: board.modules.map((m) =>
            m.id === moduleId ? { ...m, ...patch } : m,
          ),
        }),
        opts,
      );
    },

    updateModulesBatch: (updates) => {
      const map = new Map(updates.map((u) => [u.id, u.patch]));
      mutateActiveBoard((board) => ({
        ...board,
        modules: board.modules.map((m) => {
          const patch = map.get(m.id);
          return patch ? { ...m, ...patch } : m;
        }),
      }));
    },

    updateModuleSlot: (moduleId, slotId, patch, opts) => {
      mutateActiveBoard(
        (board) => ({
          ...board,
          modules: board.modules.map((m) => {
            if (m.id !== moduleId) return m;
            return {
              ...m,
              slots: m.slots.map((s) =>
                s.id === slotId ? ({ ...s, ...patch, imageUrl: undefined } as ModuleSlot) : s,
              ),
            };
          }),
        }),
        opts,
      );
    },

    replaceBoardModules: (modules) => {
      mutateActiveBoard((board) => ({
        ...board,
        modules,
      }));
    },

    deleteModules: (ids) => {
      const setIds = new Set(ids);
      mutateActiveBoard((board) => ({
        ...board,
        modules: board.modules.filter((m) => !setIds.has(m.id) || m.locked),
      }));
    },

    duplicateModules: (ids) => {
      const project = get().currentProject;
      const board = getActiveBoardFromProject(project);
      if (!board) return [];

      const idSet = new Set(ids);
      let maxZ = board.modules.reduce((acc, m) => Math.max(acc, m.zIndex), -1);
      const clones: ModuleInstance[] = [];

      for (const mod of board.modules) {
        if (!idSet.has(mod.id)) continue;
        clones.push({
          ...structuredClone(mod),
          id: createId('mod'),
          name: `${mod.name} 副本`,
          xMm: Math.min(board.widthMm - mod.widthMm, mod.xMm + 8),
          yMm: Math.min(board.heightMm - mod.heightMm, mod.yMm + 8),
          locked: false,
          groupId: undefined,
          zIndex: ++maxZ,
          slots: mod.slots.map((s) => ({ ...structuredClone(s), id: createId('slot') })),
        });
      }

      if (clones.length > 0) {
        mutateActiveBoard((b) => ({
          ...b,
          modules: [...b.modules, ...clones],
        }));
      }
      return clones.map((c) => c.id);
    },

    pasteModules: (modules) => {
      const board = getActiveBoardFromProject(get().currentProject);
      if (!board || modules.length === 0) return [];
      let maxZ = board.modules.reduce((acc, m) => Math.max(acc, m.zIndex), -1);
      const clones = modules.map((mod) => ({
        ...structuredClone(mod),
        id: createId('mod'),
        xMm: Math.min(board.widthMm - mod.widthMm, mod.xMm + 10),
        yMm: Math.min(board.heightMm - mod.heightMm, mod.yMm + 10),
        locked: false,
        groupId: undefined,
        zIndex: ++maxZ,
        slots: mod.slots.map((s) => ({ ...structuredClone(s), id: createId('slot') })),
      }));
      mutateActiveBoard((b) => ({
        ...b,
        modules: [...b.modules, ...clones],
      }));
      return clones.map((c) => c.id);
    },

    toggleLockModules: (ids) => {
      const setIds = new Set(ids);
      mutateActiveBoard((board) => {
        const targets = board.modules.filter((m) => setIds.has(m.id));
        const shouldLock = targets.some((m) => !m.locked);
        return {
          ...board,
          modules: board.modules.map((m) =>
            setIds.has(m.id) ? { ...m, locked: shouldLock } : m,
          ),
        };
      });
    },

    groupModules: (ids) => {
      if (ids.length < 2) return;
      const groupId = createId('grp');
      const setIds = new Set(ids);
      mutateActiveBoard((board) => ({
        ...board,
        modules: board.modules.map((m) =>
          setIds.has(m.id) ? { ...m, groupId } : m,
        ),
      }));
    },

    ungroupModules: (ids) => {
      const setIds = new Set(ids);
      mutateActiveBoard((board) => {
        const affectedGroups = new Set(
          board.modules
            .filter((m) => setIds.has(m.id) && m.groupId)
            .map((m) => m.groupId as string),
        );
        return {
          ...board,
          modules: board.modules.map((m) =>
            setIds.has(m.id) || (m.groupId && affectedGroups.has(m.groupId))
              ? { ...m, groupId: undefined }
              : m,
          ),
        };
      });
    },

    alignSelected: (ids, direction, target) => {
      mutateActiveBoard((board) => {
        const modules = alignModules(board.modules, ids, direction, board, target);
        return modules === board.modules ? board : { ...board, modules };
      });
    },

    distributeSelected: (ids, axis, options) => {
      mutateActiveBoard((board) => {
        const modules = distributeModules(board.modules, ids, axis, options);
        return modules === board.modules ? board : { ...board, modules };
      });
    },

    reorderZIndex: (ids, action) => {
      mutateActiveBoard((board) => ({
        ...board,
        modules: reorderModuleZIndex(board.modules, ids, action),
      }));
    },

    applyTemplateToActiveBoard: (template) => {
      const current = get().currentProject;
      if (!current) return;

      commitProjectMutation((project) => {
        const board = getActiveBoardFromProject(project);
        if (!board) return project;
        const cloned = cloneModulesWithNewIds(template.modules);
        const nextBoard: Board = {
          ...board,
          sizePreset: template.boardSizePreset,
          widthMm: template.widthMm,
          heightMm: template.heightMm,
          backgroundColor: template.theme.backgroundColor,
          decorativeStyle: template.theme.decorativeStyle,
          showBoardHeader: template.showBoardHeader ?? true,
          headerTitle: template.headerTitle,
          headerSubtitle: template.headerSubtitle,
          modules: cloned,
        };
        return {
          ...project,
          theme: { ...template.theme, id: project.theme.id },
          boards: project.boards.map((b) => (b.id === board.id ? nextBoard : b)),
        };
      });
    },

    addAsset: async (assetInput) => {
      const current = get().currentProject;
      if (!current || deletingProjects.has(current.id)) return null;
      if (assetInput.finishedBoardId && !current.boards.some((board) => board.id === assetInput.finishedBoardId)) {
        return null;
      }
      const asset: Asset = {
        ...assetInput,
        id: createId('asset'),
        projectId: current.id,
        category: assetInput.category ?? 'general',
        isMasterLocked: assetInput.isMasterLocked ?? false,
        createdAt: Date.now(),
      };
      await saveStoredAsset(asset);
      if (asset.finishedBoardId && !get().projects
        .find((project) => project.id === current.id)?.boards.some((board) => board.id === asset.finishedBoardId)) {
        await deleteStoredAsset(asset.id);
        return null;
      }
      set((state) => state.currentProject?.id === current.id
        ? { assets: [asset, ...state.assets] }
        : state);
      return asset;
    },

    updateAssetTag: async (assetId, category) => {
      const updated = await updateStoredAsset(assetId, { category });
      if (!updated) return;
      set((state) => ({
        assets: state.assets.map((a) => (a.id === assetId ? updated : a)),
      }));
    },

    setMasterAsset: async (assetId) => {
      const current = get().currentProject;
      if (!current) return;
      const nextAssets: Asset[] = [];
      for (const a of get().assets) {
        const shouldLock = a.id === assetId;
        if (a.isMasterLocked !== shouldLock) {
          const updated = await updateStoredAsset(a.id, {
            isMasterLocked: shouldLock,
            category: shouldLock ? 'master' : a.category,
          });
          if (updated) nextAssets.push(updated);
        } else {
          nextAssets.push(a);
        }
      }
      if (get().currentProject?.id === current.id) set({ assets: nextAssets });
      commitProjectMutation((p) => ({
        ...p,
        masterAssetId: assetId,
      }), { projectId: current.id });
    },

    extractPaletteFromMaster: async (assetId) => {
      const asset = get().assets.find((a) => a.id === assetId);
      if (!asset) return;
      const metrics = await analyzeImagePaletteAndWhitespace(asset.dataUrl);
      const colors = [
        metrics.accentHex,
        metrics.secondaryHex,
        metrics.backgroundHex,
      ];

      commitProjectMutation((project) => {
        const nextTheme: Theme = {
          ...project.theme,
          accentColor: metrics.accentHex,
          backgroundColor: metrics.backgroundHex,
          primaryColor: metrics.textHex,
          textColor: metrics.textHex,
        };
        const nextProfile: IPProfile = {
          ...project.ipProfile,
          primaryColors: colors,
        };
        const nextBoards = project.boards.map((b) => {
          const themed = applyThemeToBoard(b, nextTheme);
          return {
            ...themed,
            modules: themed.modules.map((m) => {
              if (m.definitionId !== 'visual_primary_colors') return m;
              const paletteHexes = [
                { hex: metrics.accentHex, name: '母版主色', ratio: 50 },
                { hex: metrics.secondaryHex, name: '母版辅色', ratio: 30 },
                { hex: metrics.backgroundHex, name: '基底留白', ratio: 20 },
              ];
              let sIdx = 0;
              return {
                ...m,
                slots: m.slots.map((s) => {
                  if (s.type !== 'swatch') return s;
                  const p = paletteHexes[sIdx++];
                  return p
                    ? { ...s, hex: p.hex, name: p.name, ratioPct: p.ratio }
                    : s;
                }),
              };
            }),
          };
        });
        return {
          ...project,
          theme: nextTheme,
          ipProfile: nextProfile,
          boards: nextBoards,
        };
      }, { projectId: asset.projectId });
    },

    removeAsset: async (assetId) => {
      const projectId = get().currentProject?.id;
      await deleteStoredAsset(assetId);
      set((state) => ({
        assets: state.assets.filter((a) => a.id !== assetId),
      }));
      if (projectId) {
        commitProjectMutation(
          (project) => {
            const hasReference = project.boards.some((board) => board.layoutReferenceAssetId === assetId);
            if (project.masterAssetId !== assetId && !hasReference) return project;
            return {
              ...project,
              masterAssetId: project.masterAssetId === assetId ? undefined : project.masterAssetId,
              boards: project.boards.map((board) => board.layoutReferenceAssetId === assetId
                ? { ...board, layoutReferenceAssetId: undefined }
                : board),
            };
          },
          { projectId, recordHistory: false },
        );
      }
    },

    saveCurrentBoardAsTemplate: async (name, category, description) => {
      const current = get().currentProject;
      const board = getActiveBoardFromProject(current);
      if (!current || !board) return null;
      const template: Template = {
        id: createId('tpl'),
        name: name.trim() || `${board.title} 模板`,
        category,
        description: description.trim() || `保存自项目「${current.name}」`,
        tags: [board.sizePreset, `${board.modules.length} 模块`],
        isBuiltIn: false,
        theme: structuredClone(current.theme),
        boardSizePreset: board.sizePreset,
        widthMm: board.widthMm,
        heightMm: board.heightMm,
        showBoardHeader: board.showBoardHeader,
        headerTitle: board.headerTitle,
        headerSubtitle: board.headerSubtitle,
        modules: cloneModulesWithNewIds(board.modules),
        createdAt: Date.now(),
      };
      await saveCustomTemplate(template);
      set((state) => ({ customTemplates: [template, ...state.customTemplates] }));
      return template;
    },

    removeCustomTemplate: async (id) => {
      await deleteCustomTemplate(id);
      set((state) => ({
        customTemplates: state.customTemplates.filter((t) => t.id !== id),
      }));
    },

    undo: () => {
      const { history, currentProject, projects } = get();
      if (!history || !currentProject || !canUndo(history)) return;
      if (historyCoalesceTimer) {
        clearTimeout(historyCoalesceTimer);
        historyCoalesceTimer = null;
      }
      const prevHistory = undoHistory(history);
      const snap = prevHistory.present;
      const restored: Project = {
        ...currentProject,
        boards: structuredClone(snap.boards),
        activeBoardId: snap.activeBoardId,
        theme: structuredClone(snap.theme),
        ipProfile: structuredClone(snap.ipProfile),
        masterAssetId: snap.masterAssetId,
        updatedAt: Date.now(),
      };
      set({
        history: prevHistory,
        currentProject: restored,
        projects: projects.map((p) => (p.id === restored.id ? restored : p)),
      });
      scheduleAutoSave(restored);
    },

    redo: () => {
      const { history, currentProject, projects } = get();
      if (!history || !currentProject || !canRedo(history)) return;
      const nextHistory = redoHistory(history);
      const snap = nextHistory.present;
      const restored: Project = {
        ...currentProject,
        boards: structuredClone(snap.boards),
        activeBoardId: snap.activeBoardId,
        theme: structuredClone(snap.theme),
        ipProfile: structuredClone(snap.ipProfile),
        masterAssetId: snap.masterAssetId,
        updatedAt: Date.now(),
      };
      set({
        history: nextHistory,
        currentProject: restored,
        projects: projects.map((p) => (p.id === restored.id ? restored : p)),
      });
      scheduleAutoSave(restored);
    },

    canUndo: () => {
      const h = get().history;
      return h ? canUndo(h) : false;
    },

    canRedo: () => {
      const h = get().history;
      return h ? canRedo(h) : false;
    },

    saveNow: async () => {
      const project = get().currentProject;
      if (project) await flushProjectSave(project.id);
    },
  };
});

export function useAllTemplates(): Template[] {
  const customTemplates = useProjectStore((s) => s.customTemplates);
  return [...customTemplates, ...BUILTIN_TEMPLATES];
}
