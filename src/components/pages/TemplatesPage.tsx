import { Check, Layers, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BoardMiniPreview } from '@/components/editor/BoardMiniPreview';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { TEMPLATE_CATEGORIES } from '@/modules/presets/templates';
import type { Template, TemplateCategory } from '@/schemas/project';
import { useEditorStore } from '@/store/editorStore';
import { useAllTemplates, useProjectStore } from '@/store/projectStore';

export function TemplatesPage() {
  const allTemplates = useAllTemplates();
  const currentProject = useProjectStore((s) => s.currentProject);
  const createFromTemplate = useProjectStore((s) => s.createFromTemplate);
  const applyTemplateToActiveBoard = useProjectStore(
    (s) => s.applyTemplateToActiveBoard,
  );
  const removeCustomTemplate = useProjectStore((s) => s.removeCustomTemplate);

  const setRoute = useEditorStore((s) => s.setRoute);
  const clearSelection = useEditorStore((s) => s.clearSelection);

  const [selectedCategory, setSelectedCategory] = useState<
    TemplateCategory | 'all'
  >('all');
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);

  const filtered = useMemo(() => {
    if (selectedCategory === 'all') return allTemplates;
    return allTemplates.filter((t) => t.category === selectedCategory);
  }, [allTemplates, selectedCategory]);

  return (
    <div className="h-full overflow-y-auto bg-[var(--surface-page)]">
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">模板中心</h1>
            <p className="text-xs text-[var(--text-muted)]">
              全部模板均为真实可编辑的模块化结构配置（含位置、尺寸、内嵌槽位与主题规范），导入后可自由调整。
            </p>
          </div>
          <Badge variant="outline">共 {allTemplates.length} 套模板</Badge>
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`rounded-[6px] border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent-text)]'
                : 'border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:bg-[var(--surface-sunken)]'
            }`}
          >
            全部分类
          </button>
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-[6px] border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent-text)]'
                  : 'border-[var(--border-default)] bg-white text-[var(--text-secondary)] hover:bg-[var(--surface-sunken)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Template Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-[6px] border border-[var(--border-default)] bg-white p-3.5 transition-colors hover:border-[var(--border-strong)]"
            >
              <div className="space-y-3">
                <div
                  className="cursor-pointer"
                  onClick={() => setPreviewTemplate(tpl)}
                >
                  <BoardMiniPreview
                    widthMm={tpl.widthMm}
                    heightMm={tpl.heightMm}
                    backgroundColor={tpl.theme.backgroundColor}
                    accentColor={tpl.theme.accentColor}
                    modules={tpl.modules}
                    showHeader={tpl.showBoardHeader ?? true}
                    className="h-52"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="accent">{tpl.category}</Badge>
                    <span className="text-[12px] text-[var(--text-muted)] studio-tabular">
                      {tpl.widthMm}×{tpl.heightMm}mm · {tpl.modules.length} 模块
                    </span>
                  </div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {tpl.name}
                  </h2>
                  <p className="line-clamp-2 text-[12px] text-[var(--text-muted)]">
                    {tpl.description}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--border-default)] pt-3">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={async () => {
                    if (!await createFromTemplate(tpl)) return;
                    clearSelection();
                    setRoute('workbench');
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  用此模板新建
                </Button>
                {currentProject && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      applyTemplateToActiveBoard(tpl);
                      clearSelection();
                      setRoute('workbench');
                    }}
                  >
                    <Check className="h-3.5 w-3.5" />
                    应用到当前页
                  </Button>
                )}
                {!tpl.isBuiltIn && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => void removeCustomTemplate(tpl.id)}
                    title="删除自定义模板"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Template Structure Preview Modal */}
      <Dialog
        open={Boolean(previewTemplate)}
        onOpenChange={(open) => !open && setPreviewTemplate(null)}
      >
        <DialogContent className="max-w-2xl">
          {previewTemplate && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <DialogTitle>{previewTemplate.name}</DialogTitle>
                  <Badge variant="accent">{previewTemplate.category}</Badge>
                </div>
                <DialogDescription>
                  {previewTemplate.description}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 md:grid-cols-2">
                <BoardMiniPreview
                  widthMm={previewTemplate.widthMm}
                  heightMm={previewTemplate.heightMm}
                  backgroundColor={previewTemplate.theme.backgroundColor}
                  accentColor={previewTemplate.theme.accentColor}
                  modules={previewTemplate.modules}
                  showHeader={previewTemplate.showBoardHeader ?? true}
                  className="h-72"
                />
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                    <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
                    包含的可编辑模块（{previewTemplate.modules.length} 个）
                  </div>
                  <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                    {previewTemplate.modules.map((m, i) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-[4px] border border-[var(--border-default)] bg-[var(--surface-panel)] px-2 py-1"
                      >
                        <span className="font-medium text-[var(--text-primary)]">
                          {i + 1}. {m.name}
                        </span>
                        <span className="text-[12px] text-[var(--text-muted)] studio-tabular">
                          {m.widthMm}×{m.heightMm}mm
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button
                      className="flex-1"
                      onClick={async () => {
                        if (!await createFromTemplate(previewTemplate)) return;
                        setPreviewTemplate(null);
                        clearSelection();
                        setRoute('workbench');
                      }}
                    >
                      使用此模板新建项目
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
