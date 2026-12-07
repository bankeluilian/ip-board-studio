import {
  FileCode2,
  PanelRightClose,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { runQualityCheck } from '@/engine/qualityCheck';
import type { Board } from '@/schemas/board';
import type { ImageSlot } from '@/schemas/module';
import type { Project } from '@/schemas/project';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';
import { BoardInspector } from './BoardInspector';
import { ModuleInspector } from './ModuleInspector';
import { PromptAndTokensPanel } from './PromptAndTokensPanel';
import { QualityCheckPanel } from './QualityCheckPanel';

interface InspectorPanelProps {
  project: Project;
  board: Board;
  onOpenImageCrop: (moduleId: string, slot: ImageSlot) => void;
  onCollapse?: () => void;
}

export function InspectorPanel({
  project,
  board,
  onOpenImageCrop,
  onCollapse,
}: InspectorPanelProps) {
  const [rightTab, setRightTab] = useState<'props' | 'prompt' | 'qa'>('props');
  const selectedModuleIds = useEditorStore((s) => s.selectedModuleIds);
  const assets = useProjectStore((s) => s.assets);

  const selectedModules = board.modules.filter((m) =>
    selectedModuleIds.includes(m.id),
  );

  const qaAlertCount = useMemo(() => {
    const r = runQualityCheck(project, board, assets);
    return r.errorCount + r.warningCount;
  }, [project, board, assets]);

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden border-l border-[var(--border-default)] bg-[var(--surface-panel)]">
      <div className="flex h-10 shrink-0 items-center justify-between px-3.5">
        <h2 className="text-[13px] font-bold tracking-tight text-[var(--text-primary)]">
          属性检查与实时输出
        </h2>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            title="收起面板（]）"
            aria-label="收起属性检查面板"
            className="rounded p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-sunken)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Top 3 High-Frequency Workbench Tabs */}
      <div className="flex shrink-0 border-b border-[var(--border-default)] px-2">
        {(
          [
            { id: 'props', label: '属性编辑', icon: SlidersHorizontal },
            { id: 'prompt', label: '样式与提示词', icon: FileCode2 },
            {
              id: 'qa',
              label: qaAlertCount > 0 ? `质检(${qaAlertCount})` : '质检',
              icon: ShieldCheck,
            },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = rightTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setRightTab(id)}
              className={`relative flex flex-1 items-center justify-center gap-1 whitespace-nowrap px-1 py-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                active ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
              {active && (
                <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-[var(--accent)]" />
              )}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {rightTab === 'props' &&
          (selectedModules.length === 0 ? (
            <BoardInspector project={project} board={board} />
          ) : (
            <ModuleInspector
              selectedModules={selectedModules}
              onOpenImageCrop={onOpenImageCrop}
            />
          ))}

        {rightTab === 'prompt' && (
          <PromptAndTokensPanel
            project={project}
            board={board}
            assets={assets}
          />
        )}

        {rightTab === 'qa' && (
          <QualityCheckPanel
            project={project}
            board={board}
            assets={assets}
          />
        )}
      </div>
    </aside>
  );
}
