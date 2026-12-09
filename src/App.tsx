import { useEffect, useState } from 'react';
import { NewProjectModal } from '@/components/editor/NewProjectModal';
import { StartBoardModal } from '@/components/editor/StartBoardModal';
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
  const hasUnsavedChanges = useProjectStore((s) => s.hasUnsavedChanges);
  const activeRoute = useEditorStore((s) => s.activeRoute);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [startBoardOpen, setStartBoardOpen] = useState(false);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const confirmDiscard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', confirmDiscard);
    return () => window.removeEventListener('beforeunload', confirmDiscard);
  }, [hasUnsavedChanges]);

  return (
    <TooltipProvider delayDuration={250}>
      <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[var(--surface-page)] text-[var(--text-primary)]">
        <TopNav onOpenNewProject={() => setNewProjectOpen(true)} />

        {/* pb-14 clears the fixed mobile tab bar; md:pb-0 once it disappears. */}
        <main className="min-h-0 flex-1 overflow-hidden pb-14 md:pb-0">
          {!initialized ? (
            <div className="flex h-full items-center justify-center text-[13px] text-[var(--text-muted)]">
              正在初始化本地工作区与 IndexedDB 存储...
            </div>
          ) : (
            <>
              {activeRoute === 'home' && (
                <HomePage onOpenNewProject={() => setNewProjectOpen(true)} onStartBoard={() => setStartBoardOpen(true)} />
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
        {startBoardOpen && <StartBoardModal onClose={() => setStartBoardOpen(false)} />}
      </div>
    </TooltipProvider>
  );
}
