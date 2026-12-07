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
import { useProjectStore } from '@/store/projectStore';

interface TopNavProps {
  onOpenNewProject: () => void;
}

const NAV_ITEMS: Array<{
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: '首页', icon: Home },
  { id: 'projects', label: '项目中心', icon: FolderKanban },
  { id: 'templates', label: '模板中心', icon: LayoutGrid },
  { id: 'workbench', label: '编辑工作台', icon: PenTool },
  { id: 'export', label: '导出中心', icon: Download },
];

export function TopNav({ onOpenNewProject }: TopNavProps) {
  const activeRoute = useEditorStore((s) => s.activeRoute);
  const setRoute = useEditorStore((s) => s.setRoute);
  const currentProject = useProjectStore((s) => s.currentProject);
  const saveStatus = useProjectStore((s) => s.saveStatus);

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#e1dfd8] bg-white px-3 lg:px-4">
      <div className="flex min-w-0 items-center gap-3 lg:gap-5">
        {/* Studio Brand Logo */}
        <button
          type="button"
          onClick={() => setRoute('home')}
          className="flex shrink-0 items-center gap-2 text-left cursor-pointer"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-[#d46b2c]/40 bg-[#f7ece4]">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 text-[#d46b2c]"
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
          <div>
            <div className="flex items-center gap-1.5 leading-none">
              <span className="text-sm font-semibold tracking-tight text-[#1f2124] whitespace-nowrap">
                IP Board Studio
              </span>
            </div>
            <div className="mt-0.5 hidden text-[10px] tracking-wide text-[#8a8d94] sm:block whitespace-nowrap">
              Modular IP Design Board Builder
            </div>
          </div>
        </button>

        {/* Primary 5-Page Navigation (always visible & fixed) */}
        <nav className="flex min-w-0 items-center gap-0.5 overflow-x-auto lg:gap-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeRoute === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setRoute(id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-[5px] px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer lg:px-2.5 ${
                  active
                    ? 'bg-[#efede8] text-[#1f2124]'
                    : 'text-[#5a5d64] hover:bg-[#f6f5f2] hover:text-[#1f2124]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    active ? 'text-[#d46b2c]' : 'text-[#8a8d94]'
                  }`}
                />
                {label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right Active Project & Quick CTA */}
      <div className="flex shrink-0 items-center gap-2">
        {currentProject && (
          <div className="hidden items-center gap-2 rounded-[5px] border border-[#e1dfd8] bg-[#faf8f4] px-2 py-1 md:flex">
            <span className="max-w-[120px] truncate text-[11px] font-medium text-[#1f2124] xl:max-w-[180px]">
              {currentProject.name}
            </span>
            <Badge variant={saveStatus === 'dirty' ? 'accent' : 'outline'}>
              {saveStatus === 'saving'
                ? '保存中'
                : saveStatus === 'dirty'
                  ? '待保存'
                  : '已保存'}
            </Badge>
          </div>
        )}

        <Button size="sm" onClick={onOpenNewProject} className="shrink-0">
          <Plus className="h-3.5 w-3.5" />
          新建项目
        </Button>
      </div>
    </header>
  );
}
