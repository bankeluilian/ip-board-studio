import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';
import { BOARD_SIZE_PRESETS, type BoardSizePreset } from '@/utils/units';

interface NewProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NewProjectModal({ open, onOpenChange }: NewProjectModalProps) {
  const createNewProject = useProjectStore((s) => s.createNewProject);
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const setRoute = useEditorStore((s) => s.setRoute);
  const clearSelection = useEditorStore((s) => s.clearSelection);

  const [name, setName] = useState('新 IP 形象展板项目');
  const [themePrompt, setThemePrompt] = useState('非遗文化 / 原创潮玩吉祥物设计');
  const [sizePreset, setSizePreset] = useState<BoardSizePreset>('A3_PORTRAIT');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const project = await createNewProject(
        name.trim() || '未命名 IP 展板项目',
        themePrompt.trim() || '原创 IP 形象设计',
        sizePreset,
      );
      if (!project) return;
      clearSelection();
      onOpenChange(false);
      setRoute('workbench');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>新建 IP 展板项目</DialogTitle>
          <DialogDescription>
            设置项目名称、IP 核心主题与默认展板画幅，创建后即可进入自由模块化工作台。
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              项目名称
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：模板项目 1 · IP 展板"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              IP 主题设定（供 AI 策划与提示词编译器读取）
            </label>
            <Input
              value={themePrompt}
              onChange={(e) => setThemePrompt(e.target.value)}
              placeholder="例如：IP 形象展板排版、三视图与衍生矩阵..."
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              默认画布规格
            </label>
            <Select
              value={sizePreset}
              onValueChange={(v) => setSizePreset(v as BoardSizePreset)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(BOARD_SIZE_PRESETS)
                  .filter((p) => p.id !== 'CUSTOM')
                  .map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          {saveStatus === 'error' && (
            <p role="alert" className="text-xs text-[var(--danger)]">
              当前项目保存失败，请重试。
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? '创建中...' : '创建并进入工作台'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
