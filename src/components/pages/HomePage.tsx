import {
  ArrowRight,
  Cpu,
  Download,
  FolderOpen,
  Layers,
  Magnet,
  Plus,
  Upload,
} from 'lucide-react';
import { useMemo, useRef } from 'react';
import { BoardMiniPreview } from '@/components/editor/BoardMiniPreview';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { parseImportedProjectJson } from '@/engine/export';
import { createSampleSeriesProject } from '@/modules/presets/samples';
import { BUILTIN_TEMPLATES } from '@/modules/presets/templates';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';

interface HomePageProps {
  onOpenNewProject: () => void;
}

export function HomePage({ onOpenNewProject }: HomePageProps) {
  const projects = useProjectStore((s) => s.projects);
  const openProject = useProjectStore((s) => s.openProject);
  const createFromTemplate = useProjectStore((s) => s.createFromTemplate);
  const createSampleProject = useProjectStore((s) => s.createSampleProject);
  const importProjectBundle = useProjectStore((s) => s.importProjectBundle);

  const setRoute = useEditorStore((s) => s.setRoute);
  const clearSelection = useEditorStore((s) => s.clearSelection);

  const importRef = useRef<HTMLInputElement | null>(null);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const { project, assets } = await parseImportedProjectJson(file);
    if (!await importProjectBundle(project, assets)) return;
    clearSelection();
    setRoute('workbench');
  };

  const sampleProject = useMemo(() => createSampleSeriesProject(), []);
  const recentProjects = projects.slice(0, 3);
  const featuredTemplates = BUILTIN_TEMPLATES.slice(0, 4);

  return (
    <div className="h-full overflow-y-auto bg-[var(--surface-page)]">
      <input
        ref={importRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImport}
      />

      <div className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        {/* Hero Header */}
        <section className="grid gap-6 rounded-[8px] border border-[var(--border-default)] bg-white p-6 lg:grid-cols-[1.25fr_1fr]">
          <div className="flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              {/* Badges wrap as a group; the English tagline is hidden on narrow
                  screens where it only wraps into two ragged lines. */}
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent" className="hidden sm:inline-flex">
                  Modular IP Design Board Builder
                </Badge>
                <Badge variant="outline">A3 / A4 · 300 DPI · 毫米精确标尺</Badge>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                IP Board Studio — 专业模块化 IP 形象展板在线编辑器
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)]">
                面向 IP 角色设计师与文创团队的模块化排版工作台。从 8 大类可编辑 IP 模块库拖拽板块至真实毫米画布，通过屏幕像素级智能吸附完成严谨排版，一键触发 AI 内容规划与三方案自动布局，并实时编译与画布完全一致的 AI 绘图提示词及 300 DPI 印刷级导出。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button size="lg" onClick={onOpenNewProject}>
                <Plus className="h-4 w-4" />
                新建展板项目
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => setRoute('workbench')}
              >
                进入编辑工作台
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => importRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                导入项目 JSON
              </Button>
            </div>
          </div>

          {/* Live Sample Series Preview Card */}
          {sampleProject && (
            <div className="flex flex-col justify-between rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-panel)] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[12px] font-medium text-[var(--accent)]">
                    内置示例系列展板（5 页全套）
                  </span>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {sampleProject.name}
                  </h2>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (!await createSampleProject()) return;
                    clearSelection();
                    setRoute('workbench');
                  }}
                >
                  用示例创建项目
                </Button>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {sampleProject.boards.slice(0, 3).map((b) => (
                  <div key={b.id} className="space-y-1">
                    <BoardMiniPreview
                      widthMm={b.widthMm}
                      heightMm={b.heightMm}
                      backgroundColor={b.backgroundColor}
                      accentColor={sampleProject.theme.accentColor}
                      modules={b.modules}
                      className="h-32"
                    />
                    <p className="truncate text-[12px] text-[var(--text-secondary)]">
                      {b.title}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Core Capabilities */}
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Layers,
              title: '8 类可编辑 IP 模块',
              desc: '覆盖角色三视图、档案、色板、表情包、文化叙事、文创与品牌应用，每个子槽均可编辑。',
            },
            {
              icon: Magnet,
              title: '屏幕像素级智能吸附',
              desc: '基于 Konva 二维画布，自动对齐中心线、安全边距、模块边缘与等间距辅助参考线。',
            },
            {
              icon: Cpu,
              title: 'AI 规划 · 布局 · 提示词',
              desc: '支持内容规划、自动排版、参考图风格分析和实时自然语言提示词。',
            },
            {
              icon: Download,
              title: '300 DPI 与批量交付',
              desc: '导出高清 PNG、多页 PDF、可复用 JSON 配置和排版提示词 TXT，支持系列打包。',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-[6px] border border-[var(--border-default)] bg-white p-4"
            >
              <Icon className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="mt-2.5 text-xs font-semibold text-[var(--text-primary)]">
                {title}
              </h3>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-muted)]">
                {desc}
              </p>
            </div>
          ))}
        </section>

        {/* Recent Projects */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              最近编辑项目
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRoute('projects')}
            >
              查看全部项目 ({projects.length})
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {recentProjects.map((proj) => {
              const activeBoard =
                proj.boards.find((b) => b.id === proj.activeBoardId) ??
                proj.boards[0];
              return (
                <div
                  key={proj.id}
                  onClick={async () => {
                    if (!await openProject(proj.id)) return;
                    clearSelection();
                    setRoute('workbench');
                  }}
                  className="group flex cursor-pointer items-center gap-3 rounded-[6px] border border-[var(--border-default)] bg-white p-3 transition-colors hover:border-[var(--accent)]"
                >
                  {activeBoard && (
                    <BoardMiniPreview
                      widthMm={activeBoard.widthMm}
                      heightMm={activeBoard.heightMm}
                      backgroundColor={activeBoard.backgroundColor}
                      accentColor={proj.theme.accentColor}
                      modules={activeBoard.modules}
                      className="h-24 w-18 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="truncate text-xs font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                      {proj.name}
                    </div>
                    <p className="line-clamp-2 text-[12px] text-[var(--text-muted)]">
                      {proj.themePrompt}
                    </p>
                    <div className="flex items-center gap-2 pt-1 text-[12px] text-[var(--text-muted)]">
                      <span>{proj.boards.length} 张展板</span>
                      <span>·</span>
                      <span>
                        {new Date(proj.updatedAt).toLocaleDateString('zh-CN')}
                      </span>
                    </div>
                  </div>
                  <FolderOpen className="h-4 w-4 shrink-0 text-[var(--border-strong)] group-hover:text-[var(--accent)]" />
                </div>
              );
            })}
          </div>
        </section>

        {/* Recommended Templates */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              可编辑模板推荐
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRoute('templates')}
            >
              浏览全部 8 大类模板
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {featuredTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-[6px] border border-[var(--border-default)] bg-white p-3"
              >
                <div className="space-y-2">
                  <BoardMiniPreview
                    widthMm={tpl.widthMm}
                    heightMm={tpl.heightMm}
                    backgroundColor={tpl.theme.backgroundColor}
                    accentColor={tpl.theme.accentColor}
                    modules={tpl.modules}
                    showHeader={tpl.showBoardHeader ?? true}
                    className="h-40"
                  />
                  <div>
                    <Badge variant="outline">{tpl.category}</Badge>
                    <h3 className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      {tpl.name}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-[12px] text-[var(--text-muted)]">
                      {tpl.description}
                    </p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={async () => {
                    if (!await createFromTemplate(tpl)) return;
                    clearSelection();
                    setRoute('workbench');
                  }}
                >
                  使用此模板新建
                </Button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
