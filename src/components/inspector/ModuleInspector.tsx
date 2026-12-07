import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  BoxSelect,
  ChevronDown,
  Copy,
  Group,
  Lock,
  Trash2,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CommitInput, CommitNumberField } from '@/components/ui/CommitInput';
import { FontSelect } from '@/components/ui/FontSelect';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import type {
  HeaderStyle,
  ImageSlot,
  InternalLayoutMode,
  ModuleImportance,
  ModuleInstance,
  ModuleStyle,
} from '@/schemas/module';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';
import { SlotEditors } from './SlotEditors';

interface ModuleInspectorProps {
  selectedModules: ModuleInstance[];
  onOpenImageCrop: (moduleId: string, slot: ImageSlot) => void;
}

export function ModuleInspector({
  selectedModules,
  onOpenImageCrop,
}: ModuleInspectorProps) {
  const [subTab, setSubTab] = useState<'design' | 'content'>('design');
  const selectModules = useEditorStore((s) => s.selectModules);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const updateModule = useProjectStore((s) => s.updateModule);
  const toggleLockModules = useProjectStore((s) => s.toggleLockModules);
  const duplicateModules = useProjectStore((s) => s.duplicateModules);
  const deleteModules = useProjectStore((s) => s.deleteModules);
  const groupModules = useProjectStore((s) => s.groupModules);
  const ungroupModules = useProjectStore((s) => s.ungroupModules);
  const alignSelected = useProjectStore((s) => s.alignSelected);
  const distributeSelected = useProjectStore((s) => s.distributeSelected);
  const reorderZIndex = useProjectStore((s) => s.reorderZIndex);

  const selectedIds = selectedModules.map((m) => m.id);

  if (selectedModules.length > 1) {
    const hasGroup = selectedModules.some((m) => Boolean(m.groupId));
    return (
      <ScrollArea className="h-full">
        <div className="divide-y divide-[var(--border-default)]">
          <div className="flex items-center gap-2.5 px-3.5 py-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)]">
              <BoxSelect className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <strong className="block text-xs font-bold text-[var(--text-primary)]">
                已选择 {selectedModules.length} 个模块
              </strong>
              <small className="text-[12px] text-[var(--text-muted)]">
                批量对齐、分布、编组与图层管理
              </small>
            </div>
            <Button variant="ghost" size="xs" onClick={clearSelection}>
              画布
            </Button>
          </div>

          <div className="space-y-2 px-3.5 py-3">
            <span className="text-xs font-semibold text-[var(--text-primary)]">批量对齐</span>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  ['left', '左对齐'],
                  ['center-h', '水平居中'],
                  ['right', '右对齐'],
                  ['top', '顶对齐'],
                  ['middle-v', '垂直居中'],
                  ['bottom', '底对齐'],
                ] as const
              ).map(([dir, label]) => (
                <Button
                  key={dir}
                  variant="outline"
                  size="xs"
                  onClick={() => alignSelected(selectedIds, dir)}
                >
                  {label}
                </Button>
              ))}
            </div>

            {selectedModules.length >= 3 && (
              <div className="grid grid-cols-2 gap-1 pt-1">
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => distributeSelected(selectedIds, 'horizontal')}
                >
                  水平等距分布
                </Button>
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => distributeSelected(selectedIds, 'vertical')}
                >
                  垂直等距分布
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-2 px-3.5 py-3">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              编组与批量操作
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <Button
                variant="outline"
                size="xs"
                onClick={() => groupModules(selectedIds)}
              >
                <Group className="h-3 w-3" /> 编组
              </Button>
              <Button
                variant="outline"
                size="xs"
                disabled={!hasGroup}
                onClick={() => ungroupModules(selectedIds)}
              >
                <Ungroup className="h-3 w-3" /> 解组
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => toggleLockModules(selectedIds)}
              >
                <Lock className="h-3 w-3" /> 锁定/解锁
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  const clones = duplicateModules(selectedIds);
                  if (clones.length > 0) selectModules(clones);
                }}
              >
                <Copy className="h-3 w-3" /> 复制所选
              </Button>
            </div>
            <Button
              variant="destructive"
              size="xs"
              className="w-full"
              onClick={() => {
                deleteModules(selectedIds);
                clearSelection();
              }}
            >
              <Trash2 className="h-3 w-3" /> 删除未锁定模块
            </Button>
          </div>
        </div>
      </ScrollArea>
    );
  }

  const mod = selectedModules[0];
  const updateStyle = (patch: Partial<ModuleStyle>, debounced = false) => {
    updateModule(
      mod.id,
      { style: { ...mod.style, ...patch } },
      debounced ? { debounceHistoryMs: 400 } : undefined,
    );
  };

  return (
    <div className="flex h-full flex-col">
      {/* Reference-style Selection Card */}
      <div className="flex shrink-0 items-center gap-2.5 border-b border-[var(--border-default)] px-3.5 py-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)]">
          <BoxSelect className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <strong className="block truncate text-xs font-bold text-[var(--text-primary)]">
            {mod.name}
          </strong>
          <small className="text-[12px] text-[var(--text-muted)]">
            {mod.locked ? '图层已锁定' : `层级 #${mod.zIndex + 1} · 可编辑模块`}
          </small>
        </div>
        <Button
          variant={mod.locked ? 'secondary' : 'ghost'}
          size="icon-sm"
          onClick={() => toggleLockModules([mod.id])}
          title={mod.locked ? '解锁模块' : '锁定模块'}
        >
          {mod.locked ? (
            <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
          ) : (
            <Unlock className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>

      {/* Reference-style 设计 / 内容 + 画布 return */}
      <div className="flex shrink-0 items-center border-b border-[var(--border-default)] px-3">
        <button
          type="button"
          onClick={() => setSubTab('design')}
          className={`relative px-3 py-2 text-xs font-semibold cursor-pointer ${
            subTab === 'design' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
          }`}
        >
          设计
          {subTab === 'design' && (
            <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] bg-[var(--accent)]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('content')}
          className={`relative px-3 py-2 text-xs font-semibold cursor-pointer ${
            subTab === 'content' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
          }`}
        >
          内容 ({mod.slots.length})
          {subTab === 'content' && (
            <span className="absolute bottom-0 left-1.5 right-1.5 h-[2px] bg-[var(--accent)]" />
          )}
        </button>
        <button
          type="button"
          onClick={clearSelection}
          className="ml-auto px-2 py-1.5 text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
        >
          返回画布
        </button>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        {subTab === 'design' ? (
          <div className="divide-y divide-[var(--border-default)]">
            <details className="inspector-details" open>
              <summary className="flex h-10 cursor-pointer items-center justify-between px-3.5 text-xs font-semibold text-[var(--text-primary)]">
                <span>位置与尺寸 (mm)</span>
                <ChevronDown className="chevron-icon h-3.5 w-3.5 text-[var(--text-muted)] transition-transform" />
              </summary>
              <div className="space-y-2 px-3.5 pb-3.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <CommitNumberField
                    label="X"
                    value={mod.xMm}
                    disabled={mod.locked}
                    onCommit={(xMm) => updateModule(mod.id, { xMm })}
                  />
                  <CommitNumberField
                    label="Y"
                    value={mod.yMm}
                    disabled={mod.locked}
                    onCommit={(yMm) => updateModule(mod.id, { yMm })}
                  />
                  <CommitNumberField
                    label="宽"
                    value={mod.widthMm}
                    min={12}
                    disabled={mod.locked}
                    onCommit={(widthMm) => updateModule(mod.id, { widthMm })}
                  />
                  <CommitNumberField
                    label="高"
                    value={mod.heightMm}
                    min={12}
                    disabled={mod.locked}
                    onCommit={(heightMm) => updateModule(mod.id, { heightMm })}
                  />
                  <CommitNumberField
                    label="旋转"
                    suffix="°"
                    value={mod.rotation}
                    min={-360}
                    max={360}
                    step={1}
                    disabled={mod.locked}
                    onCommit={(rotation) => updateModule(mod.id, { rotation })}
                  />
                  <CommitNumberField
                    label="透明"
                    suffix="%"
                    value={Math.round(mod.style.opacity * 100)}
                    min={10}
                    max={100}
                    step={5}
                    onCommit={(pct) => updateStyle({ opacity: pct / 100 })}
                  />
                </div>

                <div>
                  <span className="text-[12px] text-[var(--text-muted)]">AI 布局重要度权重</span>
                  <Select
                    value={mod.importance}
                    onValueChange={(v) =>
                      updateModule(mod.id, {
                        importance: v as ModuleImportance,
                      })
                    }
                  >
                    <SelectTrigger className="mt-0.5 h-7 bg-[var(--surface-raised)]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hero">主视觉 Hero</SelectItem>
                      <SelectItem value="primary">核心板块 Primary</SelectItem>
                      <SelectItem value="secondary">辅助说明 Secondary</SelectItem>
                      <SelectItem value="detail">细节角标 Detail</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </details>

            <details className="inspector-details" open>
              <summary className="flex h-10 cursor-pointer items-center justify-between px-3.5 text-xs font-semibold text-[var(--text-primary)]">
                <span>外观与标题样式</span>
                <ChevronDown className="chevron-icon h-3.5 w-3.5 text-[var(--text-muted)] transition-transform" />
              </summary>
              <div className="space-y-2.5 px-3.5 pb-3.5">
                <div>
                  <span className="text-[12px] text-[var(--text-muted)]">模块标题</span>
                  <CommitInput
                    value={mod.name}
                    onCommit={(name) => updateModule(mod.id, { name })}
                    className="mt-0.5"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <span className="text-[12px] text-[var(--text-muted)]">背景色</span>
                    <div className="mt-0.5 flex items-center gap-1">
                      <input
                        type="color"
                        value={mod.style.backgroundColor}
                        onChange={(e) =>
                          updateStyle({ backgroundColor: e.target.value }, true)
                        }
                        className="h-6 w-6 shrink-0 cursor-pointer rounded border border-[var(--border-default)] bg-white p-0.5"
                      />
                      <CommitInput
                        value={mod.style.backgroundColor}
                        onCommit={(backgroundColor) =>
                          updateStyle({ backgroundColor })
                        }
                        className="h-6 font-mono text-[12px]"
                      />
                    </div>
                  </div>
                  <div>
                    <span className="text-[12px] text-[var(--text-muted)]">边框色</span>
                    <div className="mt-0.5 flex items-center gap-1">
                      <input
                        type="color"
                        value={mod.style.borderColor}
                        onChange={(e) =>
                          updateStyle({ borderColor: e.target.value }, true)
                        }
                        className="h-6 w-6 shrink-0 cursor-pointer rounded border border-[var(--border-default)] bg-white p-0.5"
                      />
                      <CommitInput
                        value={mod.style.borderColor}
                        onCommit={(borderColor) => updateStyle({ borderColor })}
                        className="h-6 font-mono text-[12px]"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <CommitNumberField
                    label="边框"
                    value={mod.style.borderWidthMm}
                    min={0}
                    max={6}
                    step={0.1}
                    onCommit={(borderWidthMm) => updateStyle({ borderWidthMm })}
                  />
                  <CommitNumberField
                    label="圆角"
                    value={mod.style.borderRadiusMm}
                    min={0}
                    max={20}
                    step={0.5}
                    onCommit={(borderRadiusMm) =>
                      updateStyle({ borderRadiusMm })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-[var(--text-secondary)]">柔和投影</span>
                  <Switch
                    checked={mod.style.shadowEnabled}
                    onCheckedChange={(v) => updateStyle({ shadowEnabled: v })}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-[var(--text-secondary)]">显示标题栏</span>
                  <Switch
                    checked={mod.showHeader}
                    onCheckedChange={(v) =>
                      updateModule(mod.id, { showHeader: v })
                    }
                  />
                </div>

                {mod.showHeader && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <Select
                      value={mod.style.headerStyle}
                      onValueChange={(v) =>
                        updateStyle({ headerStyle: v as HeaderStyle })
                      }
                    >
                      <SelectTrigger className="h-7 bg-[var(--surface-raised)]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bar">竖条强调</SelectItem>
                        <SelectItem value="pill">胶囊色块</SelectItem>
                        <SelectItem value="underline">底线分割</SelectItem>
                        <SelectItem value="minimal">极简无装饰</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="flex items-center gap-1 rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] px-1.5">
                      <input
                        type="color"
                        value={mod.style.accentColor}
                        onChange={(e) =>
                          updateStyle({ accentColor: e.target.value }, true)
                        }
                        className="h-5 w-5 shrink-0 cursor-pointer rounded border border-[var(--border-default)] p-0"
                      />
                      <span className="font-mono text-[12px] text-[var(--text-secondary)]">
                        {mod.style.accentColor}
                      </span>
                    </div>
                  </div>
                )}

                {mod.showHeader && (
                  <div className="space-y-1">
                    <span className="text-[12px] text-[var(--text-muted)]">标题字体</span>
                    <FontSelect
                      value={mod.style.titleFontFamily}
                      onChange={(titleFontFamily) =>
                        updateStyle({ titleFontFamily })
                      }
                      sampleText={mod.name}
                      weight="700"
                      ariaLabel="模块标题字体"
                      className="h-7 bg-[var(--surface-raised)]"
                    />
                    <div className="flex justify-between text-[12px] text-[var(--text-muted)]">
                      <span>标题字号</span>
                      <span className="studio-tabular">
                        {mod.style.titleFontSizePt} pt
                      </span>
                    </div>
                    <Slider
                      min={7}
                      max={28}
                      step={0.5}
                      value={[mod.style.titleFontSizePt]}
                      onValueChange={([v]) =>
                        updateStyle({ titleFontSizePt: v }, true)
                      }
                    />
                  </div>
                )}
              </div>
            </details>

            <details className="inspector-details" open>
              <summary className="flex h-10 cursor-pointer items-center justify-between px-3.5 text-xs font-semibold text-[var(--text-primary)]">
                <span>图层与快捷操作</span>
                <ChevronDown className="chevron-icon h-3.5 w-3.5 text-[var(--text-muted)] transition-transform" />
              </summary>
              <div className="space-y-2 px-3.5 pb-4">
                <div className="grid grid-cols-4 gap-1">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => reorderZIndex([mod.id], 'front')}
                    title="置于顶层"
                  >
                    <ArrowUpToLine className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => reorderZIndex([mod.id], 'forward')}
                    title="上移一层"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => reorderZIndex([mod.id], 'backward')}
                    title="下移一层"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => reorderZIndex([mod.id], 'back')}
                    title="置于底层"
                  >
                    <ArrowDownToLine className="h-3 w-3" />
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => {
                      const clones = duplicateModules([mod.id]);
                      if (clones.length > 0) selectModules(clones);
                    }}
                  >
                    <Copy className="h-3 w-3" /> 复制模块
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={mod.locked}
                    onClick={() => {
                      deleteModules([mod.id]);
                      clearSelection();
                    }}
                    className="text-[var(--danger)]"
                  >
                    <Trash2 className="h-3 w-3" /> 删除模块
                  </Button>
                </div>
              </div>
            </details>
          </div>
        ) : (
          <div className="space-y-3 p-3.5">
            <div className="space-y-2 rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] p-2.5">
              <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                内部结构排布模式
              </span>
              <Select
                value={mod.internalLayout}
                onValueChange={(v) =>
                  updateModule(mod.id, {
                    internalLayout: v as InternalLayoutMode,
                  })
                }
              >
                <SelectTrigger className="h-7">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="single">单区铺满 Single</SelectItem>
                  <SelectItem value="stack">垂直堆叠 Stack</SelectItem>
                  <SelectItem value="row-2">双列横排 2-Col</SelectItem>
                  <SelectItem value="row-3">三列横排 3-Col（三视图）</SelectItem>
                  <SelectItem value="row-5">五列横排 5-Col（动作/纹样）</SelectItem>
                  <SelectItem value="grid-2x2">四宫格 2×2</SelectItem>
                  <SelectItem value="grid-3x2">六宫格 3×2（灵感/衍生）</SelectItem>
                  <SelectItem value="grid-4x2">八宫格 4×2（表情设计）</SelectItem>
                  <SelectItem value="hero-strip">主图带三小图 Hero-Strip</SelectItem>
                  <SelectItem value="split-top-image">上图下文 Split-Top</SelectItem>
                  <SelectItem value="split-left-image">左图右文 Split-Left</SelectItem>
                  <SelectItem value="profile-list">档案列表 Profile</SelectItem>
                  <SelectItem value="swatch-row">色卡横排 Swatch</SelectItem>
                </SelectContent>
              </Select>

              <div className="grid grid-cols-2 gap-1.5">
                <CommitNumberField
                  label="内边距"
                  value={mod.internalPaddingMm}
                  min={0}
                  max={16}
                  step={0.5}
                  onCommit={(internalPaddingMm) =>
                    updateModule(mod.id, { internalPaddingMm })
                  }
                />
                <CommitNumberField
                  label="槽间距"
                  value={mod.internalGapMm}
                  min={0}
                  max={12}
                  step={0.5}
                  onCommit={(internalGapMm) =>
                    updateModule(mod.id, { internalGapMm })
                  }
                />
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[12px] text-[var(--text-secondary)]">显示子区域角标</span>
                <Switch
                  checked={mod.showSlotLabels}
                  onCheckedChange={(v) =>
                    updateModule(mod.id, { showSlotLabels: v })
                  }
                />
              </div>
            </div>

            <SlotEditors module={mod} onOpenImageCrop={onOpenImageCrop} />
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
