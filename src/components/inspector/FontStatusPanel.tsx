import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FontCheckReport, FontIssue } from '@/engine/fontCheck';

export type FontCheckScope = 'board' | 'project';

interface FontStatusPanelProps {
  report: FontCheckReport | null;
  checking: boolean;
  loading: boolean;
  onLoadFonts: () => void;
  scope?: FontCheckScope;
  boardCount?: number;
  onScopeChange?: (scope: FontCheckScope) => void;
}

const MAX_LISTED_USAGES = 4;

/**
 * Collapse per-usage rows into unique "board / module" labels. A single font
 * issue can hit dozens of slots, and listing each one repeats the same board
 * name over and over — unreadable and useless for judging blast radius.
 */
function summariseUsages(usages: FontIssue['usages']): string {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const u of usages) {
    const label = u.moduleName
      ? `${u.boardTitle} / ${u.moduleName}`
      : u.boardTitle;
    if (seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
  }
  const shown = labels.slice(0, MAX_LISTED_USAGES);
  const rest = labels.length - shown.length;
  return shown.join('、') + (rest > 0 ? ` 等 ${labels.length} 处` : '');
}

function IssueRow({ issue }: { issue: FontIssue }) {
  const isError = issue.severity === 'error';
  return (
    <li className="flex gap-2 rounded-[4px] border border-[var(--border-subtle)] bg-white px-2.5 py-2">
      <AlertTriangle
        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
          isError ? 'text-[var(--danger)]' : 'text-[var(--warning)]'
        }`}
      />
      <div className="min-w-0 space-y-0.5">
        <p className="text-[12px] font-medium text-[var(--text-primary)]">{issue.title}</p>
        <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">{issue.detail}</p>
        {issue.usages.length > 0 && (
          <p className="text-[12px] text-[var(--text-muted)]">
            影响：{summariseUsages(issue.usages)}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * Pre-export font report. Canvas text is rasterised with whatever font is
 * available at that moment, so this surfaces silent fallbacks before the user
 * hands a board off.
 */
export function FontStatusPanel({
  report,
  checking,
  loading,
  onLoadFonts,
  scope = 'board',
  boardCount = 1,
  onScopeChange,
}: FontStatusPanelProps) {
  if (!report) {
    return (
      <div className="flex items-center gap-2 rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-panel)] px-3 py-2 text-xs text-[var(--text-muted)]">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        正在检查字体…
      </div>
    );
  }

  const hasIssues = report.issues.length > 0;
  const busy = checking || loading;

  return (
    <div
      className={`space-y-2 rounded-[6px] border px-3 py-2.5 ${
        report.errorCount > 0
          ? 'border-[var(--danger-border)] bg-[var(--danger-soft)]'
          : hasIssues
            ? 'border-[var(--warning-border)] bg-[var(--warning-soft)]'
            : 'border-[var(--success-border)] bg-[var(--success-soft)]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {hasIssues ? (
            <AlertTriangle
              className={`h-4 w-4 ${
                report.errorCount > 0 ? 'text-[var(--danger)]' : 'text-[var(--warning)]'
              }`}
            />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
          )}
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            字体检查
          </span>
          <span className="text-[12px] text-[var(--text-muted)]">
            {hasIssues
              ? `${report.errorCount} 个阻断问题 · ${report.warningCount} 个提示`
              : scope === 'project' && boardCount > 1
                ? `全部 ${report.families.length} 款字体可正常导出（已覆盖 ${boardCount} 页）`
                : `全部 ${report.families.length} 款字体可正常导出`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {boardCount > 1 && onScopeChange && (
            <div
              role="group"
              aria-label="字体检查范围"
              className="inline-flex rounded-[6px] border border-[var(--border-default)] bg-white p-0.5"
            >
              {(
                [
                  ['board', '当前展板'],
                  ['project', `全部 ${boardCount} 页`],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => onScopeChange(value)}
                  className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    scope === value
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <Button
            variant="outline"
            size="xs"
            disabled={busy}
            onClick={onLoadFonts}
          >
            {busy ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            {loading ? '加载中…' : '加载字体并重新检查'}
          </Button>
        </div>
      </div>

      {report.families.length > 0 && (
        <p className="text-[12px] text-[var(--text-muted)]">
          使用中：{report.families.join('、')}
        </p>
      )}

      {hasIssues && (
        <ul className="space-y-1.5">
          {report.issues.map((issue, index) => (
            <IssueRow key={`${issue.family}-${issue.kind}-${index}`} issue={issue} />
          ))}
        </ul>
      )}
    </div>
  );
}
