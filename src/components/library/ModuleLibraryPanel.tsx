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
      className={`group relative flex min-h-[46px] items-stretch rounded-[6px] border border-[#ebe8df] bg-[#fffefa] transition-colors hover:border-[#dedacf] hover:bg-[#f8f4ed] ${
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
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[5px] bg-[#f0eee6] text-[#586556]">
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 leading-snug">
          <strong className="block truncate text-[12px] font-semibold text-[#252923]">
            {def.name}
          </strong>
          <small className="block truncate text-[10.5px] text-[#6d7169]">
            {def.description}
          </small>
        </span>
        <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#929285] group-hover:opacity-0" />
      </div>

      <button
        type="button"
        title="一键添加到画布"
        aria-label={`添加${def.name}`}
        onClick={(e) => {
          e.stopPropagation();
          onQuickAdd(def.id);
        }}
        className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-[4px] bg-[#f8f4ed] text-[#c85f34] opacity-0 transition-opacity hover:bg-[#f5eae3] group-hover:opacity-100 focus:opacity-100 cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface ModuleLibraryPanelProps {
  board: Board;
  onOpenShortcuts: () => void;
}

export function ModuleLibraryPanel({
  board,
  onOpenShortcuts,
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
  const assetCount = useProjectStore((s) => s.assets.length);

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
    <aside className="flex h-full w-full flex-col overflow-hidden border-r border-[#e8e6de] bg-[#fbfaf7]">
      {/* Panel Header */}
      <div className="flex h-10 shrink-0 items-center justify-between px-3.5">
        <h2 className="text-[13px] font-bold tracking-tight text-[#252923]">
          模块与素材库
        </h2>
      </div>

      {/* Reference-style Underline Tabs */}
      <div className="flex shrink-0 border-b border-[#e8e6de] px-2">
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
              className={`relative flex flex-1 items-center justify-center gap-1 whitespace-nowrap px-0.5 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                active ? 'text-[#c85f34]' : 'text-[#6d7169] hover:text-[#252923]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
              {active && (
                <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-[#c85f34]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: 8-Category Collapsible Accordion Library */}
      {tab === 'library' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="p-2.5 pb-1.5">
            <div className="flex h-8 items-center gap-1.5 rounded-[6px] border border-[#e2e1d9] bg-[#fffefa] px-2.5 focus-within:border-[#c85f34]">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#75766a]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索 8 类 49 种 IP 模块..."
                aria-label="搜索模块"
                className="min-w-0 flex-1 bg-transparent text-xs text-[#252923] placeholder:text-[#8a8d94] focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="清空搜索"
                  className="text-[#75766a] hover:text-[#252923] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <ScrollArea className="min-h-0 flex-1">
            <div className="px-2.5 pb-3">
              {filteredCategories.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#77796e]">
                  未找到匹配模块
                </p>
              ) : (
                filteredCategories.map((cat) => {
                  const isOpen = Boolean(search.trim()) || expanded.has(cat.id);
                  return (
                    <section
                      key={cat.id}
                      className="border-b border-[#eeece5] py-1 last:border-b-0"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleCategory(cat.id)}
                        className="flex h-8 w-full items-center gap-2 px-1 text-left text-xs transition-colors hover:text-[#c85f34] cursor-pointer"
                      >
                        <span className="w-4 text-[10px] font-medium text-[#707368] studio-tabular">
                          {cat.code}
                        </span>
                        <strong className="flex-1 font-semibold text-[#363b33]">
                          {cat.label}
                        </strong>
                        <span className="text-[10px] text-[#707368] studio-tabular">
                          {cat.items.length}
                        </span>
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-[#707368]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-[#707368]" />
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
              <div className="rounded-[6px] border border-dashed border-[#d5d2c8] bg-[#fffefa] p-4 text-center text-xs text-[#77796e]">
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
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-[5px] border px-2 py-1.5 transition-colors ${
                      active
                        ? 'border-[#c85f34] bg-[#f5eae3]/70 text-[#a34c32]'
                        : 'border-transparent bg-[#fffefa] text-[#363b33] hover:border-[#e8e6de]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-medium">
                          {mod.name}
                        </span>
                        {mod.groupId && <Badge variant="accent">组</Badge>}
                      </div>
                      <div className="text-[10px] text-[#77796e] studio-tabular">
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
                          <EyeOff className="h-3.5 w-3.5 text-[#a8ac9d]" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => toggleLockModules([mod.id])}
                        title={mod.locked ? '解锁' : '锁定'}
                      >
                        {mod.locked ? (
                          <Lock className="h-3.5 w-3.5 text-[#c85f34]" />
                        ) : (
                          <Unlock className="h-3.5 w-3.5 text-[#8a8d94]" />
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
        className="flex h-9 shrink-0 items-center gap-2 border-t border-[#e8e6de] px-3.5 text-xs text-[#666b5f] hover:text-[#c85f34] cursor-pointer"
      >
        <CircleHelp className="h-3.5 w-3.5" />
        <span className="flex-1 text-left">操作快捷键</span>
        <kbd className="rounded-[4px] border border-[#e1ddd3] bg-[#f5f2ea] px-1.5 py-0.5 font-mono text-[10px]">
          ?
        </kbd>
      </button>
    </aside>
  );
}
