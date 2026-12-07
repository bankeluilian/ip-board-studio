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
import { Textarea } from '@/components/ui/textarea';
import { TEMPLATE_CATEGORIES } from '@/modules/presets/templates';
import type { TemplateCategory } from '@/schemas/project';
import { useProjectStore } from '@/store/projectStore';

interface SaveTemplateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultName: string;
}

export function SaveTemplateModal({
  open,
  onOpenChange,
  defaultName,
}: SaveTemplateModalProps) {
  const saveCurrentBoardAsTemplate = useProjectStore(
    (s) => s.saveCurrentBoardAsTemplate,
  );
  const [name, setName] = useState(defaultName);
  const [category, setCategory] = useState<TemplateCategory>('模块网格式');
  const [description, setDescription] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCurrentBoardAsTemplate(name, category, description);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>将当前展板保存为可编辑模板</DialogTitle>
          <DialogDescription>
            保存所有模块的位置、尺寸、内部结构与视觉规范到本地模板库，可在模板中心一键复用。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              模板名称
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：文旅 IP 三视图+文创标准板"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              所属模板分类
            </label>
            <Select
              value={category}
              onValueChange={(v) => setCategory(v as TemplateCategory)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TEMPLATE_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              模板简介
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="描述版式结构、适用 IP 场景..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button type="submit">保存模板</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
