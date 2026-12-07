import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import type { Board } from '@/schemas/board';
import { useProjectStore } from '@/store/projectStore';

interface QuickTextEditModalProps {
  target: { moduleId: string; slotId: string } | null;
  board: Board;
  onClose: () => void;
}

export function QuickTextEditModal({
  target,
  board,
  onClose,
}: QuickTextEditModalProps) {
  const slot = target
    ? board.modules
        .find((m) => m.id === target.moduleId)
        ?.slots.find((s) => s.id === target.slotId)
    : undefined;

  if (!target || slot?.type !== 'text') return null;

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>编辑文本内容 · {slot.label}</DialogTitle>
          <DialogDescription>
            修改后将实时更新画布渲染并自动保存。
          </DialogDescription>
        </DialogHeader>
        <QuickTextForm
          key={`${target.moduleId}-${target.slotId}`}
          moduleId={target.moduleId}
          slotId={target.slotId}
          initialText={slot.text}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}

function QuickTextForm({
  moduleId,
  slotId,
  initialText,
  onClose,
}: {
  moduleId: string;
  slotId: string;
  initialText: string;
  onClose: () => void;
}) {
  const updateModuleSlot = useProjectStore((s) => s.updateModuleSlot);
  const [text, setText] = useState(initialText);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        updateModuleSlot(moduleId, slotId, { text });
        onClose();
      }}
    >
      <Textarea
        rows={5}
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoFocus
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          取消
        </Button>
        <Button type="submit">保存文本</Button>
      </div>
    </form>
  );
}
