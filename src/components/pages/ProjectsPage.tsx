import {
  Copy,
  Download,
  Edit2,
  FolderOpen,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { exportProjectJson, parseImportedProjectJson } from '@/engine/export';
import type { Project } from '@/schemas/project';
import { listProjectAssets } from '@/services/storage';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';

interface ProjectsPageProps {
  onOpenNewProject: () => void;
}

export function ProjectsPage({ onOpenNewProject }: ProjectsPageProps) {
  const projects = useProjectStore((s) => s.projects);
  const currentProject = useProjectStore((s) => s.currentProject);
  const openProject = useProjectStore((s) => s.openProject);
  const renameProject = useProjectStore((s) => s.renameProject);
  const duplicateProject = useProjectStore((s) => s.duplicateProject);
  const deleteProject = useProjectStore((s) => s.deleteProject);
  const importProjectBundle = useProjectStore((s) => s.importProjectBundle);
  const createSampleProject = useProjectStore((s) => s.createSampleProject);

  const setRoute = useEditorStore((s) => s.setRoute);
  const clearSelection = useEditorStore((s) => s.clearSelection);

  const [renaming, setRenaming] = useState<Project | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [renameError, setRenameError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Project | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      const { project, assets } = await parseImportedProjectJson(file);
      if (!await importProjectBundle(project, assets)) return;
      clearSelection();
      setRoute('workbench');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : '导入失败');
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[var(--surface-page)]">
      <input
        ref={importRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImport}
      />

      <div className="mx-auto max-w-6xl space-y-6 px-6 py-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-[var(--text-primary)]">项目中心</h1>
            <p className="text-xs text-[var(--text-muted)]">
              本地 IndexedDB 自动持久化存储 · 共 {projects.length} 个 IP 展板项目
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                if (!await createSampleProject()) return;
                clearSelection();
                setRoute('workbench');
              }}
              title="从内置 5 页展板创建一个可编辑项目"
            >
              <Copy className="h-3.5 w-3.5" />
              新建示例副本
            </Button>
            <Button
              variant="outline"
              onClick={() => importRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              导入项目 JSON
            </Button>
            <Button onClick={onOpenNewProject}>
              <Plus className="h-3.5 w-3.5" />
              新建项目
            </Button>
          </div>
        </div>

        {importError && (
          <div className="rounded-[6px] border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
            {importError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((proj) => {
            const activeBoard =
              proj.boards.find((b) => b.id === proj.activeBoardId) ??
              proj.boards[0];
            const isCurrent = currentProject?.id === proj.id;
            const totalModules = proj.boards.reduce(
              (sum, b) => sum + b.modules.length,
              0,
            );

            return (
              <div
                key={proj.id}
                className={`flex flex-col justify-between rounded-[6px] border bg-white p-3.5 transition-colors ${
                  isCurrent
                    ? 'border-[var(--accent)]'
                    : 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="space-y-3">
                  {activeBoard && (
                    <BoardMiniPreview
                      widthMm={activeBoard.widthMm}
                      heightMm={activeBoard.heightMm}
                      backgroundColor={activeBoard.backgroundColor}
                      accentColor={proj.theme.accentColor}
                      modules={activeBoard.modules}
                      className="h-44 cursor-pointer"
                    />
                  )}

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {proj.name}
                      </h2>
                      {isCurrent && <Badge variant="accent">当前打开</Badge>}
                    </div>
                    <p className="line-clamp-2 text-[12px] text-[var(--text-muted)]">
                      {proj.themePrompt}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[12px] text-[var(--text-muted)] studio-tabular">
                      <span>{proj.boards.length} 页展板</span>
                      <span>·</span>
                      <span>{totalModules} 个模块</span>
                      <span>·</span>
                      <span>
                        更新于{' '}
                        {new Date(proj.updatedAt).toLocaleString('zh-CN', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-[var(--border-default)] pt-3">
                  <Button
                    size="sm"
                    onClick={async () => {
                      if (!await openProject(proj.id)) return;
                      clearSelection();
                      setRoute('workbench');
                    }}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    打开编辑
                  </Button>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="导出完整工程 JSON"
                      onClick={async () => {
                        const projAssets = await listProjectAssets(proj.id);
                        exportProjectJson(proj, projAssets);
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="重命名项目"
                      onClick={() => {
                        setRenaming(proj);
                        setNameInput(proj.name);
                        setRenameError(false);
                      }}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="复制项目"
                      onClick={() => void duplicateProject(proj.id)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="删除项目"
                      disabled={projects.length <= 1}
                      onClick={() => setConfirmDelete(proj)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Rename dialog */}
      <Dialog
        open={Boolean(renaming)}
        onOpenChange={(open) => !open && setRenaming(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>修改项目名称</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (renaming) {
                if (await renameProject(renaming.id, nameInput)) {
                  setRenaming(null);
                } else {
                  setRenameError(true);
                }
              }
            }}
          >
            <Input
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              autoFocus
              required
            />
            {renameError && (
              <p role="alert" className="text-xs text-[var(--danger)]">项目改名未保存，请重试。</p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenaming(null)}
              >
                取消
              </Button>
              <Button type="submit">保存</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm dialog */}
      <Dialog
        open={Boolean(confirmDelete)}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除项目</DialogTitle>
            <DialogDescription>
              将永久删除项目「{confirmDelete?.name}」及其关联的本地素材缓存，此操作不可撤销。
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (confirmDelete) {
                  await deleteProject(confirmDelete.id);
                  setConfirmDelete(null);
                }
              }}
            >
              确认删除
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
