import { LayoutTemplate, Lock, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { AutoLayoutScheme } from '@/engine/layout';
import type { Board } from '@/schemas/board';
import { aiLayoutService } from '@/services/aiLayout';
import { useProjectStore } from '@/store/projectStore';

interface AIAutoLayoutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  board: Board;
}

const SCHEMES: Array<{
  id: AutoLayoutScheme;
  title: string;
  desc: string;
}> = [
  {
    id: 'hero-center',
    title: '方案 A · 主视觉中心式',
    desc: '焦点模块居中放大锚定，辅助模块对称分翼或底部网格排布。',
  },
  {
    id: 'modular-grid',
    title: '方案 B · 模块网格式',
    desc: '等间距规则网格自动分配，兼顾结构严整度与多板块信息密度。',
  },
  {
    id: 'editorial-magazine',
    title: '方案 C · 杂志编辑式',
    desc: '左侧大主视觉通栏搭配右侧说明堆栈与底部延伸区，视觉节奏鲜明。',
  },
  {
    id: 'turnaround-matrix',
    title: '方案 D · 三视图工程矩阵式',
    desc: '顶部通栏排布角色三视图与比例尺，中下部自动分配细节、色板与说明模块。',
  },
];

export function AIAutoLayoutModal({
  open,
  onOpenChange,
  board,
}: AIAutoLayoutModalProps) {
  const replaceBoardModules = useProjectStore((s) => s.replaceBoardModules);
  const undo = useProjectStore((s) => s.undo);
  const canUndo = useProjectStore((s) => s.canUndo());

  const [scheme, setScheme] = useState<AutoLayoutScheme>('editorial-magazine');
  const [focusId, setFocusId] = useState<string>('auto');
  const [lastSummary, setLastSummary] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const lockedCount = board.modules.filter((m) => m.locked).length;

  const handleApply = async () => {
    setRunning(true);
    try {
      const result = await aiLayoutService.generateLayout(
        board,
        scheme,
        focusId === 'auto' ? undefined : focusId,
      );
      replaceBoardModules(result.modules);
      setLastSummary(result.summary);
    } finally {
      setRunning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>AI 自动排版引擎</DialogTitle>
            <Badge variant="accent">本地几何规则引擎 · 4 方案</Badge>
          </div>
          <DialogDescription>
            自动计算安全边距内真实毫米坐标、保持可读宽高比并执行旋转 AABB 碰撞避让；已锁定模块将保持原位不动。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            {SCHEMES.map((item) => (
              <div
                key={item.id}
                onClick={() => setScheme(item.id)}
                className={`cursor-pointer rounded-[6px] border p-2.5 transition-colors ${
                  scheme === item.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                    : 'border-[var(--border-default)] bg-[var(--surface-raised)] hover:bg-[var(--surface-panel)]'
                }`}
              >
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  {item.title}
                </div>
                <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              指定视觉重点模块
            </label>
            <Select value={focusId} onValueChange={setFocusId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">自动识别（优先主视觉 / 大模块）</SelectItem>
                {board.modules
                  .filter((m) => !m.locked)
                  .map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name} ({Math.round(m.widthMm)}×{Math.round(m.heightMm)}mm)
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          {lockedCount > 0 && (
            <div className="flex items-center gap-1.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-panel)] px-2.5 py-1.5 text-[12px] text-[var(--text-secondary)]">
              <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
              当前画布有 {lockedCount} 个已锁定模块，自动布局将自动避让它们。
            </div>
          )}

          {lastSummary && (
            <div className="rounded-[6px] border border-[var(--success)]/30 bg-[var(--success-soft)] px-2.5 py-1.5 text-[12px] text-[var(--success)]">
              {lastSummary}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!canUndo}
              onClick={undo}
            >
              <Undo2 className="h-3.5 w-3.5" /> 撤销上一步布局
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                关闭
              </Button>
              <Button
                disabled={running || board.modules.length === 0}
                onClick={handleApply}
              >
                <LayoutTemplate className="h-3.5 w-3.5" />
                {running ? '计算布局中...' : '执行自动布局'}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
