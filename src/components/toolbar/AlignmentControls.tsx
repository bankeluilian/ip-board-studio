import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { AlignmentTarget } from '@/engine/canvas';
import type { ModuleInstance } from '@/schemas/module';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';

const alignActions = [
  ['left', '左对齐', AlignStartHorizontal],
  ['center-h', '水平居中', AlignCenterHorizontal],
  ['right', '右对齐', AlignEndHorizontal],
  ['top', '顶对齐', AlignStartVertical],
  ['middle-v', '垂直居中', AlignCenterVertical],
  ['bottom', '底对齐', AlignEndVertical],
] as const;

const nativeSelectClass = 'h-8 min-w-0 rounded-md border border-[var(--border-default)] bg-[var(--surface-raised)] px-2 text-xs text-[var(--text-primary)]';

export function AlignmentControls({ selectedModules }: { selectedModules: ModuleInstance[] }) {
  const storedTarget = useEditorStore((state) => state.alignmentTarget);
  const setTarget = useEditorStore((state) => state.setAlignmentTarget);
  const align = useProjectStore((state) => state.alignSelected);
  const distribute = useProjectStore((state) => state.distributeSelected);
  const [gap, setGap] = useState('');
  const selection = selectedModules.filter((mod) => mod.visible);
  const movable = selection.filter((mod) => !mod.locked);
  const keyObject = typeof storedTarget === 'object' && storedTarget
    ? selection.find((mod) => mod.id === storedTarget.keyObjectId)
    : undefined;
  const target: AlignmentTarget = typeof storedTarget === 'string'
    ? storedTarget
    : keyObject ? { keyObjectId: keyObject.id } : movable.length > 1 ? 'selection' : 'safe-area';
  const gapMm = gap.trim() ? Number(gap) : undefined;
  const validGap = gapMm === undefined || (Number.isFinite(gapMm) && gapMm >= 0);
  const ids = selection.map((mod) => mod.id);
  const distributeCount = movable.length + (keyObject?.locked ? 1 : 0);
  const canDistribute = validGap && distributeCount >= (gapMm === undefined ? 3 : 2);
  const canAlign = movable.some((mod) => mod !== keyObject) && (target !== 'selection' || movable.length > 1);

  return (
    <div className="space-y-2.5">
      <label className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-xs font-medium">
        对齐到
        <select className={nativeSelectClass} value={typeof target === 'string' ? target : 'key'}
          onChange={(event) => {
            switch (event.target.value) {
              case 'artboard': setTarget('artboard'); break;
              case 'safe-area': setTarget('safe-area'); break;
              case 'selection': setTarget('selection'); break;
              case 'key': if (selection.length > 1) setTarget({ keyObjectId: selection[selection.length - 1].id }); break;
            }
          }}>
          <option value="selection">选区</option>
          <option value="artboard">画板边缘</option>
          <option value="safe-area">安全边距</option>
          <option value="key" disabled={selection.length < 2}>基准模块</option>
        </select>
      </label>
      {keyObject && (
        <label className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-xs font-medium">
          基准模块
          <select className={nativeSelectClass} value={keyObject.id} onChange={(event) => setTarget({ keyObjectId: event.target.value })}>
            {selection.map((mod) => <option key={mod.id} value={mod.id}>{mod.name}{mod.locked ? '（锁定）' : ''}</option>)}
          </select>
        </label>
      )}
      <div className="grid grid-cols-3 gap-1.5">
        {alignActions.map(([direction, name, Icon]) => (
          <Button key={direction} size="xs" variant="outline" disabled={!canAlign}
            onClick={() => align(ids, direction, target)}>
            <Icon className="size-3 shrink-0" aria-hidden="true" />{name}
          </Button>
        ))}
      </div>

      {selection.length > 1 && (
        <>
          <label className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-xs font-medium">
            间距（mm）
            <Input type="number" min="0" step="any" value={gap} onChange={(event) => setGap(event.target.value)}
              className="h-8 min-w-0 text-xs" placeholder="留空则自动等距" />
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <Button size="xs" variant="secondary" disabled={!canDistribute}
              onClick={() => distribute(ids, 'horizontal', { gapMm, keyObjectId: keyObject?.id })}>
              <AlignHorizontalSpaceAround className="size-3" aria-hidden="true" />水平分布
            </Button>
            <Button size="xs" variant="secondary" disabled={!canDistribute}
              onClick={() => distribute(ids, 'vertical', { gapMm, keyObjectId: keyObject?.id })}>
              <AlignVerticalSpaceAround className="size-3" aria-hidden="true" />垂直分布
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
