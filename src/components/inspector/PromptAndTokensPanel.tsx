import { Check, Copy, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  exportBoardPromptTxt,
  exportLayoutBlueprintJson,
} from '@/engine/export';
import { buildBoardPrompt } from '@/engine/promptBuilder';
import type { Board } from '@/schemas/board';
import type { Asset, Project } from '@/schemas/project';

interface PromptAndTokensPanelProps {
  project: Project;
  board: Board;
  assets: Asset[];
}

type PromptFormat = 'zh-full' | 'midjourney' | 'flux-sd' | 'structured-json';

export function PromptAndTokensPanel({
  project,
  board,
  assets,
}: PromptAndTokensPanelProps) {
  const [section, setSection] = useState<'prompts' | 'tokens' | 'blueprint'>(
    'prompts',
  );
  const [promptFormat, setPromptFormat] = useState<PromptFormat>('zh-full');
  const [tokenLang, setTokenLang] = useState<'json' | 'css'>('json');
  const [copied, setCopied] = useState<string | null>(null);

  const compiled = useMemo(
    () => buildBoardPrompt(project, board, assets),
    [project, board, assets],
  );

  const activePromptBody =
    promptFormat === 'zh-full'
      ? compiled.fullPrompt
      : promptFormat === 'midjourney'
        ? compiled.midjourneyPrompt
        : promptFormat === 'flux-sd'
          ? compiled.fluxPrompt
          : compiled.structuredJsonPrompt;

  const copy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1600);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Sub-mode switcher */}
      <div className="flex shrink-0 gap-1 border-b border-[var(--border-default)] bg-[var(--surface-panel)] p-2">
        {(
          [
            { id: 'prompts', label: 'AI 绘图提示词' },
            { id: 'tokens', label: '模板样式' },
            { id: 'blueprint', label: '布局参数' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            className={`flex-1 rounded-[4px] py-1 text-[12px] font-medium transition-colors cursor-pointer ${
              section === item.id
                ? 'bg-[var(--surface-raised)] text-[var(--accent)] shadow-xs border border-[var(--border-default)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-3 p-3">
          {section === 'prompts' && (
            <>
              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                  提示词输出格式（实时画布联动）
                </label>
                <Select
                  value={promptFormat}
                  onValueChange={(v) => setPromptFormat(v as PromptFormat)}
                >
                  <SelectTrigger className="h-7 bg-[var(--surface-raised)]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="zh-full">中文版式生图指令（纯排版无 IP 名）</SelectItem>
                    <SelectItem value="midjourney">Midjourney / Niji 参数版</SelectItem>
                    <SelectItem value="flux-sd">Flux / SD 区域描述版</SelectItem>
                    <SelectItem value="structured-json">结构化 JSON Prompt</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-1.5">
                <Button
                  size="xs"
                  className="flex-1"
                  onClick={() => void copy('active-prompt', activePromptBody)}
                >
                  {copied === 'active-prompt' ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copied === 'active-prompt' ? '已复制' : '复制当前提示词'}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => exportBoardPromptTxt(project, board, assets)}
                  title="导出 TXT 文件"
                >
                  <Download className="h-3 w-3" />
                  TXT
                </Button>
              </div>

              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] p-2.5 font-mono text-[12px] leading-relaxed text-[var(--text-primary)]">
                {activePromptBody}
              </pre>

              <div className="space-y-1 rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                    负面约束（Negative）
                  </span>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => void copy('neg', compiled.negativePrompt)}
                  >
                    {copied === 'neg' ? '已复制' : '复制'}
                  </Button>
                </div>
                <p className="font-mono text-[12px] leading-relaxed text-[var(--text-muted)]">
                  {compiled.negativePrompt}
                </p>
              </div>
            </>
          )}

          {section === 'tokens' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex rounded-[4px] border border-[var(--border-default)] bg-[var(--surface-page)] p-0.5 text-[12px]">
                  <button
                    type="button"
                    onClick={() => setTokenLang('json')}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      tokenLang === 'json'
                        ? 'bg-white font-medium text-[var(--accent)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Design Tokens JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setTokenLang('css')}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      tokenLang === 'css'
                        ? 'bg-white font-medium text-[var(--accent)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    CSS Variables
                  </button>
                </div>

                <Button
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    void copy(
                      'tokens',
                      tokenLang === 'json'
                        ? compiled.designTokensJson
                        : compiled.designTokensCss,
                    )
                  }
                >
                  {copied === 'tokens' ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  复制
                </Button>
              </div>

              <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] p-2.5 font-mono text-[12px] leading-relaxed text-[var(--text-primary)]">
                {tokenLang === 'json'
                  ? compiled.designTokensJson
                  : compiled.designTokensCss}
              </pre>
            </>
          )}

          {section === 'blueprint' && (
            <>
              <p className="text-[12px] text-[var(--text-muted)]">
                已剥离图片、IP 名称与具体文案，仅保留物理毫米坐标、相对百分比与槽位排版结构，可直接配合外接形象与文案投喂生图模型。
              </p>
              <div className="flex gap-1.5">
                <Button
                  size="xs"
                  className="flex-1"
                  onClick={() =>
                    void copy('blueprint', compiled.layoutBlueprintJson)
                  }
                >
                  {copied === 'blueprint' ? '已复制' : '复制蓝图 JSON'}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => exportLayoutBlueprintJson(project, board)}
                >
                  <Download className="h-3 w-3" />
                  .layout.json
                </Button>
              </div>
              <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] p-2.5 font-mono text-[12px] leading-relaxed text-[var(--text-primary)]">
                {compiled.layoutBlueprintJson}
              </pre>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
