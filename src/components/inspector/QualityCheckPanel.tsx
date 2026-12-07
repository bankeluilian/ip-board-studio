import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Navigation,
} from 'lucide-react';
import { useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { runQualityCheck } from '@/engine/qualityCheck';
import type { Board } from '@/schemas/board';
import type { Asset, Project } from '@/schemas/project';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';

interface QualityCheckPanelProps {
  project: Project;
  board: Board;
  assets: Asset[];
}

export function QualityCheckPanel({
  project,
  board,
  assets,
}: QualityCheckPanelProps) {
  const setActiveBoard = useProjectStore((s) => s.setActiveBoard);
  const selectModules = useEditorStore((s) => s.selectModules);
  const setActiveSlotId = useEditorStore((s) => s.setActiveSlotId);

  const report = useMemo(
    () => runQualityCheck(project, board, assets),
    [project, board, assets],
  );

  return (
    <ScrollArea className="h-full">
      <div className="space-y-3 p-3">
        <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              展板交付质检评分
            </span>
            <Badge
              variant={
                report.errorCount > 0
                  ? 'accent'
                  : report.score >= 90
                    ? 'success'
                    : 'default'
              }
              className="studio-tabular"
            >
              {report.score} 分
            </Badge>
          </div>
          <div className="mt-2 flex items-center gap-3 text-[12px] text-[var(--text-muted)] studio-tabular">
            <span className="text-[var(--danger)]">阻塞 {report.errorCount}</span>
            <span className="text-[var(--accent)]">警告 {report.warningCount}</span>
            <span>待完善 {report.infoCount}</span>
          </div>
        </div>

        {report.issues.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-[6px] border border-[var(--success)]/30 bg-[var(--success-soft)] p-5 text-center text-xs text-[var(--success)]">
            <CheckCircle2 className="h-5 w-5" />
            <p className="font-medium">所有检查项已通过，可放心导出交付。</p>
          </div>
        ) : (
          <div className="space-y-2">
            {report.issues.map((issue) => (
              <div
                key={issue.id}
                onClick={() => {
                  if (issue.boardId !== board.id) {
                    setActiveBoard(issue.boardId);
                  }
                  if (issue.moduleId) {
                    selectModules([issue.moduleId]);
                  }
                  if (issue.slotId) {
                    setActiveSlotId(issue.slotId);
                  }
                }}
                className="group cursor-pointer rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] p-2.5 transition-colors hover:border-[var(--accent)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-1.5">
                    {issue.severity === 'error' ? (
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--danger)]" />
                    ) : issue.severity === 'warning' ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    ) : (
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--info)]" />
                    )}
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      {issue.title}
                    </span>
                  </div>
                  {issue.moduleId && (
                    <Navigation className="h-3 w-3 shrink-0 text-[var(--text-muted)] opacity-0 group-hover:text-[var(--accent)] group-hover:opacity-100" />
                  )}
                </div>
                <p className="mt-1 pl-5 text-[12px] leading-relaxed text-[var(--text-muted)]">
                  {issue.detail}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </ScrollArea>
  );
}
