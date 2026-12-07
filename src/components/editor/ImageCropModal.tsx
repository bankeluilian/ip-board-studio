import { RotateCcw } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Slider } from '@/components/ui/slider';
import type { ImageSlot } from '@/schemas/module';
import { useProjectStore } from '@/store/projectStore';
import { resolveImageSlotUrl } from '@/utils/assetResolver';

interface ImageCropModalProps {
  target: { moduleId: string; slot: ImageSlot } | null;
  onClose: () => void;
}

export function ImageCropModal({ target, onClose }: ImageCropModalProps) {
  if (!target) return null;

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>图片精准裁剪与构图 · {target.slot.label}</DialogTitle>
          <DialogDescription>
            选框严格贴合图像真实边界，可直接在图上拖动选框或通过滑块精细微调。
          </DialogDescription>
        </DialogHeader>
        <ImageCropForm
          key={`${target.moduleId}-${target.slot.id}`}
          moduleId={target.moduleId}
          slot={target.slot}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}

function ImageCropForm({
  moduleId,
  slot,
  onClose,
}: {
  moduleId: string;
  slot: ImageSlot;
  onClose: () => void;
}) {
  const assets = useProjectStore((s) => s.assets);
  const updateModuleSlot = useProjectStore((s) => s.updateModuleSlot);
  const [draft, setDraft] = useState<ImageSlot>(slot);
  const imageBoxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origCropX: number;
    origCropY: number;
  } | null>(null);

  const resolvedUrl = resolveImageSlotUrl(slot, assets);

  const applyAndClose = () => {
    updateModuleSlot(moduleId, slot.id, {
      cropX: draft.cropX,
      cropY: draft.cropY,
      cropWidth: draft.cropWidth,
      cropHeight: draft.cropHeight,
      scale: draft.scale,
      offsetX: draft.offsetX,
      offsetY: draft.offsetY,
    });
    onClose();
  };

  const reset = () => {
    setDraft({
      ...draft,
      cropX: 0,
      cropY: 0,
      cropWidth: 1,
      cropHeight: 1,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
    });
  };

  const handleBoxPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origCropX: draft.cropX,
      origCropY: draft.cropY,
    };
  };

  const handleBoxPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const box = imageBoxRef.current?.getBoundingClientRect();
    if (!drag || !box || box.width < 10 || box.height < 10) return;

    const dxNorm = (e.clientX - drag.startX) / box.width;
    const dyNorm = (e.clientY - drag.startY) / box.height;
    const nextX = Math.max(0, Math.min(1 - draft.cropWidth, drag.origCropX + dxNorm));
    const nextY = Math.max(0, Math.min(1 - draft.cropHeight, drag.origCropY + dyNorm));
    setDraft((prev) => ({
      ...prev,
      cropX: Number(nextX.toFixed(3)),
      cropY: Number(nextY.toFixed(3)),
    }));
  };

  const handleBoxPointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="space-y-3">
      {resolvedUrl && (
        <div className="flex h-52 w-full items-center justify-center rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-sunken)] p-3">
          {/* Wrapper tightly wraps ONLY the rendered image bounds */}
          <div
            ref={imageBoxRef}
            className="relative inline-block max-h-full max-w-full overflow-hidden shadow-xs"
          >
            <img
              src={resolvedUrl}
              alt={draft.label}
              draggable={false}
              className="block max-h-46 max-w-full select-none"
            />
            <div
              onPointerDown={handleBoxPointerDown}
              onPointerMove={handleBoxPointerMove}
              onPointerUp={handleBoxPointerUp}
              onPointerCancel={handleBoxPointerUp}
              title="按住拖动裁剪区域"
              className="absolute cursor-move border-2 border-[var(--accent)] bg-[var(--accent)]/12 shadow-[0_0_0_9999px_rgba(25,27,23,0.35)]"
              style={{
                left: `${draft.cropX * 100}%`,
                top: `${draft.cropY * 100}%`,
                width: `${draft.cropWidth * 100}%`,
                height: `${draft.cropHeight * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="space-y-1">
          <div className="flex justify-between text-[12px] text-[var(--text-secondary)]">
            <span>水平起点 X</span>
            <span className="studio-tabular">{Math.round(draft.cropX * 100)}%</span>
          </div>
          <Slider
            min={0}
            max={Math.max(0, 0.95 - draft.cropWidth)}
            step={0.02}
            value={[draft.cropX]}
            onValueChange={([v]) => setDraft({ ...draft, cropX: v })}
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-[12px] text-[var(--text-secondary)]">
            <span>垂直起点 Y</span>
            <span className="studio-tabular">{Math.round(draft.cropY * 100)}%</span>
          </div>
          <Slider
            min={0}
            max={Math.max(0, 0.95 - draft.cropHeight)}
            step={0.02}
            value={[draft.cropY]}
            onValueChange={([v]) => setDraft({ ...draft, cropY: v })}
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-[12px] text-[var(--text-secondary)]">
            <span>裁剪宽度</span>
            <span className="studio-tabular">{Math.round(draft.cropWidth * 100)}%</span>
          </div>
          <Slider
            min={0.15}
            max={1 - draft.cropX}
            step={0.02}
            value={[draft.cropWidth]}
            onValueChange={([v]) => setDraft({ ...draft, cropWidth: v })}
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-[12px] text-[var(--text-secondary)]">
            <span>裁剪高度</span>
            <span className="studio-tabular">{Math.round(draft.cropHeight * 100)}%</span>
          </div>
          <Slider
            min={0.15}
            max={1 - draft.cropY}
            step={0.02}
            value={[draft.cropHeight]}
            onValueChange={([v]) => setDraft({ ...draft, cropHeight: v })}
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-[12px] text-[var(--text-secondary)]">
            <span>横向位移</span>
            <span className="studio-tabular">{Math.round(draft.offsetX * 100)}%</span>
          </div>
          <Slider
            min={-1}
            max={1}
            step={0.05}
            value={[draft.offsetX]}
            onValueChange={([v]) => setDraft({ ...draft, offsetX: v })}
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-[12px] text-[var(--text-secondary)]">
            <span>纵向位移</span>
            <span className="studio-tabular">{Math.round(draft.offsetY * 100)}%</span>
          </div>
          <Slider
            min={-1}
            max={1}
            step={0.05}
            value={[draft.offsetY]}
            onValueChange={([v]) => setDraft({ ...draft, offsetY: v })}
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <Button type="button" variant="ghost" size="sm" onClick={reset}>
          <RotateCcw className="h-3.5 w-3.5" /> 重置裁剪
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose}>
            取消
          </Button>
          <Button onClick={applyAndClose}>确认应用</Button>
        </div>
      </div>
    </div>
  );
}
