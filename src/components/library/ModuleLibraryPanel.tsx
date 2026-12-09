import { useDraggable } from '@dnd-kit/core';
import {
  Aperture,
  Boxes,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Eye,
  EyeOff,
  FolderHeart,
  GripVertical,
  Image as ImageIcon,
  Layers3,
  Lock,
  Palette,
  PanelLeftClose,
  Plus,
  ScanLine,
  Search,
  Shapes,
  Sparkles,
  TextCursorInput,
  Unlock,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MODULE_CATALOG, MODULE_CATEGORIES } from '@/modules';
import type { Board } from '@/schemas/board';
import type { ModuleCategoryId, ModuleDefinition } from '@/schemas/module';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';
import { AssetLibraryTab } from './AssetLibraryTab';

const MODULE_ICONS: Record<
  ModuleDefinition['icon'],
  React.ComponentType<{ className?: string }>
> = {
  image: ImageIcon,
  views: ScanLine,
  motion: Sparkles,
  inspect: Aperture,
  text: TextCursorInput,
  colors: Palette,
  box: Boxes,
  sparkle: Sparkles,
};

function DraggableModuleItem({
  def,
  onQuickAdd,
}: {
  def: ModuleDefinition;
  onQuickAdd: (defId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `lib-${def.id}`,
    data: { type: 'catalog-module', definition: def },
  });
  const Icon = MODULE_ICONS[def.icon] ?? Boxes;

  return (
    <div
      className={`group relative flex min-h-[46px] items-stretch rounded-[6px] border border-[var(--surface-sunken)] bg-[var(--surface-raised)] transition-colors hover:border-[var(--border-default)] hover:bg-[var(--surface-panel)] ${
        isDragging ? 'opacity-45' : ''
      }`}
    >
      <div
        ref={setNodeRef}
        {...listeners}
        {...attributes}
        onClick={() => {
          if (!isDragging) onQuickAdd(def.id);
        }}
        className="flex min-w-0 flex-1 cursor-grab items-center gap-2.5 p-1.5 pl-2 active:cursor-grabbing"
        title="拖拽至画布或点击添加到空位"
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[6px] bg-[var(--surface-sunken)] text-[var(--text-secondary)]">
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 leading-snug">
          <strong className="block truncate text-[12px] font-semibold text-[var(--text-primary)]">
            {def.name}
          </strong>
          <small className="block truncate text-[12px] text-[var(--text-muted)]">
            {def.description}
          </small>
        </span>
        <GripVertical className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] group-hover:opacity-0" />
      </div>

      <button
        type="button"
        title="一键添加到画布"
        aria-label={`添加${def.name}`}
        onClick={(e) => {
          e.stopPropagation();
          onQuickAdd(def.id);
        }}
        className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-[4px] bg-[var(--surface-panel)] text-[var(--accent)] opacity-0 transition-opacity hover:bg-[var(--accent-soft)] group-hover:opacity-100 focus:opacity-100 cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface ModuleLibraryPanelProps {
  board: Board;
  onOpenShortcuts: () => void;
  onCollapse?: () => void;
}

export function ModuleLibraryPanel({
  board,
  onOpenShortcuts,
  onCollapse,
}: ModuleLibraryPanelProps) {
  const [tab, setTab] = useState<'library' | 'assets' | 'layers'>('library');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Set<ModuleCategoryId>>(
    () => new Set(['character']),
  );

  const selectedModuleIds = useEditorStore((s) => s.selectedModuleIds);
  const selectModules = useEditorStore((s) => s.selectModules);
  const toggleModuleSelection = useEditorStore((s) => s.toggleModuleSelection);
  const addModuleFromDefinition = useProjectStore(
    (s) => s.addModuleFromDefinition,
  );
  const updateModule = useProjectStore((s) => s.updateModule);
  const toggleLockModules = useProjectStore((s) => s.toggleLockModules);
  const assetCount = useProjectStore((s) => s.assets.filter((asset) => !asset.finishedBoardId).length);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MODULE_CATEGORIES.map((cat) => {
      const items = MODULE_CATALOG.filter(
        (item) =>
          item.category === cat.id &&
          (q === '' ||
            item.name.toLowerCase().includes(q) ||
            item.englishName.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            cat.label.includes(q)),
      );
      return { ...cat, items };
    }).filter((cat) => cat.items.length > 0);
  }, [search]);

  const sortedLayers = useMemo(
    () => [...board.modules].sort((a, b) => b.zIndex - a.zIndex),
    [board.modules],
  );

  const toggleCategory = (id: ModuleCategoryId) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleQuickAdd = (defId: string) => {
    const created = addModuleFromDefinition(defId);
    if (created) selectModules([created.id]);
  };

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden border-r border-[var(--border-default)] bg-[var(--surface-panel)]">
      {/* Panel Header */}
      <div className="flex h-10 shrink-0 items-center justify-between px-3.5">
        <h2 className="text-[13px] font-bold tracking-tight text-[var(--text-primary)]">
          模块与素材库
        </h2>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            title="收起面板（[）"
            aria-label="收起模块与素材库"
            className="rounded p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-sunken)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Reference-style Underline Tabs */}
      <div className="flex shrink-0 border-b border-[var(--border-default)] px-2">
        {(
          [
            { id: 'library', label: '模块库', icon: Shapes },
            { id: 'assets', label: `素材(${assetCount})`, icon: FolderHeart },
            { id: 'layers', label: `图层(${board.modules.length})`, icon: Layers3 },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`relative flex flex-1 items-center justify-center gap-1 whitespace-nowrap px-0.5 py-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                active ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
              {active && (
                <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-[var(--accent)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: 8-Category Collapsible Accordion Library */}
      {tab === 'library' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="p-2.5 pb-1.5">
            <div className="flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] px-2.5 focus-within:border-[var(--accent)]">
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索 8 类 49 种 IP 模块..."
                aria-label="搜索模块"
                className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="清空搜索"
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <ScrollArea className="min-h-0 flex-1">
            <div className="px-2.5 pb-3">
              {filteredCategories.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                  未找到匹配模块
                </p>
              ) : (
                filteredCategories.map((cat) => {
                  const isOpen = Boolean(search.trim()) || expanded.has(cat.id);
                  return (
                    <section
                      key={cat.id}
                      className="border-b border-[var(--surface-sunken)] py-1 last:border-b-0"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleCategory(cat.id)}
                        className="flex h-8 w-full items-center gap-2 px-1 text-left text-xs transition-colors hover:text-[var(--accent)] cursor-pointer"
                      >
                        <span className="w-4 text-[12px] font-medium text-[var(--text-muted)] studio-tabular">
                          {cat.code}
                        </span>
                        <strong className="flex-1 font-semibold text-[var(--text-primary)]">
                          {cat.label}
                        </strong>
                        <span className="text-[12px] text-[var(--text-muted)] studio-tabular">
                          {cat.items.length}
                        </span>
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="mt-1 space-y-1 pb-1.5">
                          {cat.items.map((def) => (
                            <DraggableModuleItem
                              key={def.id}
                              def={def}
                              onQuickAdd={handleQuickAdd}
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })
              )}
            </div>
          </ScrollArea>
        </div>
      )}

      {/* Tab 2: IP Asset Library & Master Lock */}
      {tab === 'assets' && <AssetLibraryTab />}

      {/* Tab 3: Layer Tree */}
      {tab === 'layers' && (
        <ScrollArea className="min-h-0 flex-1">
          <div className="space-y-1 p-2.5">
            {sortedLayers.length === 0 ? (
              <div className="rounded-[6px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-raised)] p-4 text-center text-xs text-[var(--text-muted)]">
                画布上还没有图层，请从模块库拖入。
              </div>
            ) : (
              sortedLayers.map((mod) => {
                const active = selectedModuleIds.includes(mod.id);
                return (
                  <div
                    key={mod.id}
                    onClick={(e) => {
                      if (e.shiftKey || e.ctrlKey || e.metaKey) {
                        toggleModuleSelection(mod.id);
                      } else {
                        selectModules([mod.id]);
                      }
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-[6px] border px-2 py-1.5 transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/70 text-[var(--accent-text)]'
                        : 'border-transparent bg-[var(--surface-raised)] text-[var(--text-primary)] hover:border-[var(--border-default)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-medium">
                          {mod.name}
                        </span>
                        {mod.groupId && <Badge variant="accent">组</Badge>}
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)] studio-tabular">
                        {Math.round(mod.xMm)}, {Math.round(mod.yMm)}mm ·{' '}
                        {Math.round(mod.widthMm)}×{Math.round(mod.heightMm)}
                      </div>
                    </div>
                    <div
                      className="flex items-center gap-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          updateModule(mod.id, { visible: !mod.visible })
                        }
                        title={mod.visible ? '隐藏模块' : '显示模块'}
                      >
                        {mod.visible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-[var(--border-strong)]" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => toggleLockModules([mod.id])}
                        title={mod.locked ? '解锁' : '锁定'}
                      >
                        {mod.locked ? (
                          <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      )}

      {/* Reference-style Bottom Shortcut Help Button */}
      <button
        type="button"
        onClick={onOpenShortcuts}
        className="flex h-9 shrink-0 items-center gap-2 border-t border-[var(--border-default)] px-3.5 text-xs text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
      >
        <CircleHelp className="h-3.5 w-3.5" />
        <span className="flex-1 text-left">操作快捷键</span>
        <kbd className="rounded-[4px] border border-[var(--border-default)] bg-[var(--surface-sunken)] px-1.5 py-0.5 font-mono text-[12px]">
          ?
        </kbd>
      </button>
    </aside>
  );
}
