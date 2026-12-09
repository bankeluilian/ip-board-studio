import {
  Download,
  FolderKanban,
  Home,
  LayoutGrid,
  PenTool,
  Plus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useEditorStore, type AppRoute } from '@/store/editorStore';
import { useProjectStore, type SaveStatus } from '@/store/projectStore';

interface TopNavProps {
  onOpenNewProject: () => void;
}

const NAV_ITEMS: Array<{
  id: AppRoute;
  label: string;
  /** Shorter label for the mobile tab bar, where width is scarce. */
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: '首页', shortLabel: '首页', icon: Home },
  {
    id: 'projects',
    label: '项目中心',
    shortLabel: '项目',
    icon: FolderKanban,
  },
  { id: 'templates', label: '模板中心', shortLabel: '模板', icon: LayoutGrid },
  { id: 'workbench', label: '编辑工作台', shortLabel: '编辑', icon: PenTool },
  { id: 'export', label: '导出中心', shortLabel: '导出', icon: Download },
];

const SAVE_STATUS_TEXT: Record<SaveStatus, string> = {
  idle: '等待保存',
  dirty: '待保存',
  saving: '保存中',
  saved: '已保存',
  error: '保存失败',
};

/**
 * App chrome.
 *
 * Desktop gets a 48px top bar with the full nav. Below `md` the five
 * destinations move to a fixed bottom tab bar instead — five items in a 390px
 * top bar had to scroll horizontally, which hid the last two behind the fold.
 */
export function TopNav({ onOpenNewProject }: TopNavProps) {
  const activeRoute = useEditorStore((s) => s.activeRoute);
  const setRoute = useEditorStore((s) => s.setRoute);
  const currentProject = useProjectStore((s) => s.currentProject);
  const saveStatus = useProjectStore((s) => s.saveStatus);
  const saveError = useProjectStore((s) => s.saveError);
  const saveNow = useProjectStore((s) => s.saveNow);

  return (
    <>
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-default)] bg-[var(--surface-raised)] px-3 lg:px-4">
        <div className="flex min-w-0 items-center gap-4 lg:gap-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setRoute('home')}
            className="flex shrink-0 items-center gap-2 text-left cursor-pointer"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[var(--accent)]">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4 text-white"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="3" width="8" height="11" rx="1" />
                <rect x="13" y="3" width="8" height="7" rx="1" />
                <rect x="13" y="12" width="8" height="9" rx="1" />
                <rect x="3" y="16" width="8" height="5" rx="1" />
              </svg>
            </div>
            <div className="leading-none">
              <span className="block text-[14px] font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
                IP Board Studio
              </span>
              <span className="mt-1 hidden text-[11px] tracking-wide text-[var(--text-muted)] sm:block whitespace-nowrap">
                模块化 IP 展板设计
              </span>
            </div>
          </button>

          {/* Primary nav — desktop only */}
          <nav className="hidden min-w-0 items-center gap-1 md:flex">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeRoute === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRoute(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex shrink-0 items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      active
                        ? 'text-[var(--accent)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  />
                  {label}
                  {active && (
                    <span className="absolute inset-x-2 -bottom-[9px] h-[2px] rounded-full bg-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Active project + CTA */}
        <div className="flex shrink-0 items-center gap-2">
          {currentProject && (
            <div className="hidden items-center gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-panel)] px-2.5 py-1 lg:flex">
              <span className="max-w-[160px] truncate text-[12px] font-medium text-[var(--text-primary)] xl:max-w-[220px]">
                {currentProject.name}
              </span>
              {saveStatus !== 'error' && (
                <Badge role="status" variant={saveStatus === 'dirty' ? 'accent' : 'outline'}>
                  {SAVE_STATUS_TEXT[saveStatus]}
                </Badge>
              )}
            </div>
          )}

          {currentProject && saveStatus === 'error' && (
            <Button
              variant="outline"
              size="xs"
              className="shrink-0 text-[var(--danger)]"
              title={saveError ?? undefined}
              onClick={() => void saveNow()}
            >
              保存失败，重试
            </Button>
          )}

          <Button size="sm" onClick={onOpenNewProject} className="shrink-0">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">新建项目</span>
            <span className="sm:hidden">新建</span>
          </Button>
        </div>
      </header>

      {/* Mobile tab bar */}
      <nav
        aria-label="主导航"
        className="fixed inset-x-0 bottom-0 z-40 flex h-14 items-stretch border-t border-[var(--border-default)] bg-[var(--surface-raised)] md:hidden"
      >
        {NAV_ITEMS.map(({ id, shortLabel, icon: Icon }) => {
          const active = activeRoute === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setRoute(id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                }`}
              />
              {shortLabel}
            </button>
          );
        })}
      </nav>
    </>
  );
}
