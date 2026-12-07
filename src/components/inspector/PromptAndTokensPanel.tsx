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
      <div className="flex shrink-0 gap-1 border-b border-[#e8e6de] bg-[#fbfaf7] p-2">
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
            className={`flex-1 rounded-[4px] py-1 text-[11px] font-medium transition-colors cursor-pointer ${
              section === item.id
                ? 'bg-[#fffefa] text-[#c85f34] shadow-xs border border-[#e1dfd5]'
                : 'text-[#6d7169] hover:text-[#252923]'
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
                <label className="text-[11px] font-medium text-[#5b6257]">
                  提示词输出格式（实时画布联动）
                </label>
                <Select
                  value={promptFormat}
                  onValueChange={(v) => setPromptFormat(v as PromptFormat)}
                >
                  <SelectTrigger className="h-7 bg-[#fffefa]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="zh-full">中文全量设计指令（12 项）</SelectItem>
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

              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-[5px] border border-[#e1dfd5] bg-[#fffefa] p-2.5 font-mono text-[10.5px] leading-relaxed text-[#252923]">
                {activePromptBody}
              </pre>

              <div className="space-y-1 rounded-[5px] border border-[#e8e6de] bg-[#fffefa] p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#252923]">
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
                <p className="font-mono text-[10px] leading-relaxed text-[#6d7169]">
                  {compiled.negativePrompt}
                </p>
              </div>
            </>
          )}

          {section === 'tokens' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex rounded-[4px] border border-[#e1dfd5] bg-[#f7f7f3] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTokenLang('json')}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      tokenLang === 'json'
                        ? 'bg-white font-medium text-[#c85f34]'
                        : 'text-[#6d7169]'
                    }`}
                  >
                    Design Tokens JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setTokenLang('css')}
                    className={`rounded px-2 py-0.5 cursor-pointer ${
                      tokenLang === 'css'
                        ? 'bg-white font-medium text-[#c85f34]'
                        : 'text-[#6d7169]'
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

              <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-[5px] border border-[#e1dfd5] bg-[#fffefa] p-2.5 font-mono text-[10.5px] leading-relaxed text-[#252923]">
                {tokenLang === 'json'
                  ? compiled.designTokensJson
                  : compiled.designTokensCss}
              </pre>
            </>
          )}

          {section === 'blueprint' && (
            <>
              <p className="text-[11px] text-[#6d7169]">
                已剥离图片数据，仅保留物理毫米坐标、相对百分比与槽位结构，用于跨项目复刻或接口消费。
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
              <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-[5px] border border-[#e1dfd5] bg-[#fffefa] p-2.5 font-mono text-[10.5px] leading-relaxed text-[#252923]">
                {compiled.layoutBlueprintJson}
              </pre>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
