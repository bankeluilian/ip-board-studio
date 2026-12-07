import { useEffect, useState } from 'react';
import { NewProjectModal } from '@/components/editor/NewProjectModal';
import { TopNav } from '@/components/layout/TopNav';
import { ExportPage } from '@/components/pages/ExportPage';
import { HomePage } from '@/components/pages/HomePage';
import { ProjectsPage } from '@/components/pages/ProjectsPage';
import { TemplatesPage } from '@/components/pages/TemplatesPage';
import { WorkbenchPage } from '@/components/pages/WorkbenchPage';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';

export default function App() {
  const initialized = useProjectStore((s) => s.initialized);
  const initialize = useProjectStore((s) => s.initialize);
  const activeRoute = useEditorStore((s) => s.activeRoute);
  const [newProjectOpen, setNewProjectOpen] = useState(false);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  return (
    <TooltipProvider delayDuration={250}>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#f6f5f2] text-[#1f2124]">
        <TopNav onOpenNewProject={() => setNewProjectOpen(true)} />

        <main className="min-h-0 flex-1 overflow-hidden">
          {!initialized ? (
            <div className="flex h-full items-center justify-center text-xs text-[#6e7178]">
              正在初始化本地工作区与 IndexedDB 存储...
            </div>
          ) : (
            <>
              {activeRoute === 'home' && (
                <HomePage onOpenNewProject={() => setNewProjectOpen(true)} />
              )}
              {activeRoute === 'projects' && (
                <ProjectsPage onOpenNewProject={() => setNewProjectOpen(true)} />
              )}
              {activeRoute === 'templates' && <TemplatesPage />}
              {activeRoute === 'workbench' && <WorkbenchPage />}
              {activeRoute === 'export' && <ExportPage />}
            </>
          )}
        </main>

        <NewProjectModal
          open={newProjectOpen}
          onOpenChange={setNewProjectOpen}
        />
      </div>
    </TooltipProvider>
  );
}
