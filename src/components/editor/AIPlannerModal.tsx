import { Check, Layers, Sparkles } from 'lucide-react';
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
import { Input } from '@/components/ui/input';
import { computeAutoLayout } from '@/engine/layout';
import { getModuleDefinition, instantiateModule } from '@/modules';
import { createBlankBoard } from '@/modules/presets/samples';
import type { Board } from '@/schemas/board';
import type { ContentPlanResult } from '@/services/aiInterfaces';
import {
  aiPlannerService,
  applyTopicRewriteToModule,
} from '@/services/aiPlanner';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';

interface AIPlannerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AIPlannerModal({ open, onOpenChange }: AIPlannerModalProps) {
  const currentProject = useProjectStore((s) => s.currentProject);
  const updateProjectMeta = useProjectStore((s) => s.updateProjectMeta);
  const updateIpProfile = useProjectStore((s) => s.updateIpProfile);
  const updateTheme = useProjectStore((s) => s.updateTheme);
  const addModulesBatch = useProjectStore((s) => s.addModulesBatch);
  const updateModulesBatch = useProjectStore((s) => s.updateModulesBatch);
  const replaceProjectBoards = useProjectStore((s) => s.replaceProjectBoards);
  const selectModules = useEditorStore((s) => s.selectModules);

  const [topic, setTopic] = useState(
    currentProject?.themePrompt || 'IP 形象展板排版设计',
  );
  const [plan, setPlan] = useState<ContentPlanResult | null>(null);
  const [selectedDefIds, setSelectedDefIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const runPlan = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const result = await aiPlannerService.planFromTopic(topic);
      setPlan(result);
      setSelectedDefIds(
        new Set(
          result.recommendedModules
            .filter((m) => m.recommended)
            .map((m) => m.definitionId),
        ),
      );
      updateProjectMeta({ themePrompt: result.topic });
    } finally {
      setLoading(false);
    }
  };

  const toggleDef = (defId: string) => {
    setSelectedDefIds((prev) => {
      const next = new Set(prev);
      if (next.has(defId)) next.delete(defId);
      else next.add(defId);
      return next;
    });
  };

  const applySelectedToBoard = () => {
    if (selectedDefIds.size === 0 || !plan) return;
    updateIpProfile({
      characterName: plan.characterName,
      englishName: plan.englishName,
      identity: plan.identity,
      tagline: plan.conceptText,
      primaryColors: plan.suggestedPalette.map((p) => p.hex),
    });
    if (plan.suggestedPalette[0]) {
      updateTheme({ accentColor: plan.suggestedPalette[0].hex }, false);
    }

    const created = addModulesBatch(Array.from(selectedDefIds));
    if (created.length > 0) {
      updateModulesBatch(
        created.map((mod) => ({
          id: mod.id,
          patch: applyTopicRewriteToModule(mod, plan),
        })),
      );
      selectModules(created.map((m) => m.id));
    }
    onOpenChange(false);
  };

  const generateFullSeries = () => {
    if (!plan || !currentProject) return;
    const nextAccent = plan.suggestedPalette[0]?.hex ?? currentProject.theme.accentColor;
    const nextBg = plan.suggestedPalette[2]?.hex ?? currentProject.theme.backgroundColor;
    const nextTheme = {
      ...currentProject.theme,
      accentColor: nextAccent,
      backgroundColor: nextBg,
    };

    updateIpProfile({
      characterName: plan.characterName,
      englishName: plan.englishName,
      identity: plan.identity,
      tagline: plan.conceptText,
      primaryColors: plan.suggestedPalette.map((p) => p.hex),
    });
    updateTheme(nextTheme, false);

    const newBoards: Board[] = plan.seriesPlan.map((sp, idx) => {
      const board = createBlankBoard(currentProject.id, idx, nextTheme, {
        title: sp.title,
        role: sp.role,
      });
      board.headerTitle = `${plan.characterName} · ${sp.role}`;
      board.headerSubtitle = `${plan.englishName} · SERIES BOARD 0${idx + 1}`;
      board.modules = sp.moduleIds
        .map((defId, mIdx) => {
          const def = getModuleDefinition(defId);
          if (!def) return null;
          const inst = instantiateModule(def, 12, 32, nextTheme, mIdx);
          return applyTopicRewriteToModule(inst, plan);
        })
        .filter((m): m is NonNullable<typeof m> => Boolean(m));

      const laidOut = computeAutoLayout(board, { scheme: sp.scheme, gapMm: 5 });
      board.modules = laidOut.modules;
      return board;
    });

    replaceProjectBoards(newBoards, newBoards[0]?.id);
    selectModules([]);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>AI 内容规划助手</DialogTitle>
            <Badge variant="accent">
              {plan?.mode === 'remote-api' ? '远程大模型 API' : '本地模拟模式 · 可配置API'}
            </Badge>
          </div>
          <DialogDescription>
            输入 IP 主题（如“赛博机械兔”、“茶饮国潮吉祥物”），智能生成匹配角色设定、色板并支持一键生成多页差异化系列展板。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={runPlan} className="flex gap-2">
          <Input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="输入 IP 主题、文化背景或品类关键词..."
            className="flex-1"
          />
          <Button type="submit" disabled={loading}>
            <Sparkles className="h-3.5 w-3.5" />
            {loading ? '规划中...' : '生成内容规划'}
          </Button>
        </form>

        {plan && (
          <div className="mt-3 space-y-3">
            <div className="rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-panel)] p-2.5 text-xs text-[var(--text-primary)]">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">
                  拟定角色：{plan.characterName}（{plan.englishName}）
                </p>
                <span className="text-[12px] text-[var(--text-muted)]">{plan.providerLabel}</span>
              </div>
              <p className="mt-1 text-[var(--text-secondary)]">{plan.positioningSummary}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[12px] text-[var(--text-muted)]">推荐色系：</span>
                {plan.suggestedPalette.map((item) => (
                  <span
                    key={item.hex}
                    className="inline-flex items-center gap-1 rounded border border-[var(--border-default)] bg-[var(--surface-raised)] px-1.5 py-0.5 text-[12px] font-mono"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-xs"
                      style={{ backgroundColor: item.hex }}
                    />
                    {item.name} {item.hex} ({item.ratioPct}%)
                  </span>
                ))}
              </div>
            </div>

            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {plan.recommendedModules.map((item) => {
                const checked = selectedDefIds.has(item.definitionId);
                return (
                  <div
                    key={item.definitionId}
                    onClick={() => toggleDef(item.definitionId)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-[6px] border p-2 transition-colors ${
                      checked
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/45'
                        : 'border-[var(--border-default)] bg-[var(--surface-raised)] hover:bg-[var(--surface-panel)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-[var(--text-primary)]">
                          {item.name}
                        </span>
                        {item.boardRole && (
                          <Badge variant="outline">{item.boardRole}</Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                        {item.reason}
                      </p>
                    </div>
                    <div
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                          : 'border-[var(--border-strong)] bg-white'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] pt-3">
              <span className="text-[12px] text-[var(--text-muted)]">
                已勾选 {selectedDefIds.size} 个模块（添加后自动改写为主题文案）
              </span>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                  取消
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={generateFullSeries}
                >
                  <Layers className="h-3.5 w-3.5" />
                  一键生成 4 页系列展板
                </Button>
                <Button
                  size="sm"
                  disabled={selectedDefIds.size === 0}
                  onClick={applySelectedToBoard}
                >
                  添加到当前展板
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
