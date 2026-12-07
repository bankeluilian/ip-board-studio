import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileText,
  FolderArchive,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  exportBoardAsPng,
  exportBoardPromptTxt,
  exportBoardsAsPdf,
  exportLayoutBlueprintJson,
  exportProjectJson,
  exportSeriesBatchZip,
  renderBoardToDataUrl,
} from '@/engine/export';
import { buildBoardPrompt } from '@/engine/promptBuilder';
import { useProjectStore } from '@/store/projectStore';
import { mmToExportPx } from '@/utils/units';

export function ExportPage() {
  const currentProject = useProjectStore((s) => s.currentProject);
  const assets = useProjectStore((s) => s.assets);
  const [selectedBoardId, setSelectedBoardId] = useState<string>('');
  const [pngDpi, setPngDpi] = useState<150 | 300>(300);
  const [includeBleed, setIncludeBleed] = useState(false);
  const [previewData, setPreviewData] = useState<{
    key: string;
    url: string;
  } | null>(null);
  const [exportingTask, setExportingTask] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedBoard = useMemo(() => {
    if (!currentProject) return null;
    return (
      currentProject.boards.find((b) => b.id === selectedBoardId) ??
      currentProject.boards.find(
        (b) => b.id === currentProject.activeBoardId,
      ) ??
      currentProject.boards[0] ??
      null
    );
  }, [currentProject, selectedBoardId]);

  const previewKey =
    currentProject && selectedBoard
      ? `${currentProject.id}:${selectedBoard.id}:${currentProject.updatedAt}:${includeBleed}`
      : '';

  useEffect(() => {
    if (!currentProject || !selectedBoard || !previewKey) return;
    let cancelled = false;
    void renderBoardToDataUrl(
      selectedBoard,
      currentProject.theme,
      96,
      'image/png',
      assets,
      { includeBleed },
    ).then((url) => {
      if (!cancelled) {
        setPreviewData({ key: previewKey, url });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentProject, selectedBoard, assets, includeBleed, previewKey]);

  const previewUrl =
    previewData && previewData.key === previewKey ? previewData.url : null;
  const renderingPreview = Boolean(previewKey && !previewUrl);

  const compiledPrompt = useMemo(() => {
    if (!currentProject || !selectedBoard) return null;
    return buildBoardPrompt(currentProject, selectedBoard, assets);
  }, [currentProject, selectedBoard, assets]);

  if (!currentProject || !selectedBoard || !compiledPrompt) {
    return (
      <div className="flex h-full items-center justify-center bg-[#f7f7f3] text-xs text-[#6d7169]">
        暂无可导出的项目，请先创建或打开一个展板项目。
      </div>
    );
  }

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const bleedDelta = includeBleed ? selectedBoard.bleedMm * 2 : 0;
  const pxW = mmToExportPx(selectedBoard.widthMm + bleedDelta, pngDpi);
  const pxH = mmToExportPx(selectedBoard.heightMm + bleedDelta, pngDpi);

  return (
    <div className="h-full overflow-y-auto bg-[#f7f7f3]">
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-[#252923]">
              导出中心与 AI 提示词编译器
            </h1>
            <p className="text-xs text-[#6d7169]">
              离线高倍 Konva 渲染与画布实时 1:1 一致，支持印刷出血、双格式 JSON、多格式 AI 提示词与系列批量打包。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {selectedBoard.bleedMm > 0 && (
              <label className="flex items-center gap-2 rounded-[5px] border border-[#e1dfd5] bg-[#fffefa] px-2.5 py-1 text-xs text-[#5a5f56]">
                <span>含 {selectedBoard.bleedMm}mm 印刷出血与裁切线</span>
                <Switch
                  checked={includeBleed}
                  onCheckedChange={setIncludeBleed}
                />
              </label>
            )}
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#5a5f56]">目标展板：</span>
              <Select
                value={selectedBoard.id}
                onValueChange={setSelectedBoardId}
              >
                <SelectTrigger className="w-72 bg-[#fffefa]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {currentProject.boards.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.title} ({b.widthMm}×{b.heightMm}mm)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          {/* Left: Clean Export Preview */}
          <div className="space-y-3 rounded-[6px] border border-[#e8e6de] bg-[#fffefa] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#252923]">
                实际输出画面预览
              </span>
              <Badge variant="outline" className="studio-tabular">
                {pxW} × {pxH} px
              </Badge>
            </div>
            <div className="flex h-[430px] items-center justify-center rounded-[5px] border border-[#e8e6de] bg-[#efede6] p-3">
              {renderingPreview ? (
                <div className="flex items-center gap-2 text-xs text-[#6d7169]">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  正在渲染真实画布...
                </div>
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt={selectedBoard.title}
                  className="max-h-full max-w-full rounded-[2px] shadow-sm"
                />
              ) : null}
            </div>
            <p className="text-[11px] text-[#77796e]">
              已自动隐藏网格线与安全边距，画布外多余区域严格裁除。
            </p>
          </div>

          {/* Right: Export Actions + AI Prompt Builder */}
          <div className="rounded-[6px] border border-[#e8e6de] bg-[#fffefa] p-4">
            <Tabs defaultValue="export" className="space-y-4">
              <TabsList>
                <TabsTrigger value="export">图片 / PDF / 双 JSON 导出</TabsTrigger>
                <TabsTrigger value="prompt">
                  多格式 AI 提示词与样式蓝图
                </TabsTrigger>
              </TabsList>

              <TabsContent value="export" className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {/* PNG Export */}
                  <div className="flex flex-col justify-between rounded-[6px] border border-[#e8e6de] bg-[#fbfaf7] p-3.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#252923]">
                          <FileImage className="h-4 w-4 text-[#c85f34]" />
                          高清 PNG 图片
                        </span>
                        <Badge variant="accent">300 DPI</Badge>
                      </div>
                      <p className="text-[11px] text-[#6d7169]">
                        输出分辨率 {pxW} × {pxH} px（支持切换 150 / 300 DPI 与印刷出血裁切线）。
                      </p>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <Select
                        value={String(pngDpi)}
                        onValueChange={(v) =>
                          setPngDpi(Number(v) as 150 | 300)
                        }
                      >
                        <SelectTrigger className="w-28 bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="300">300 DPI</SelectItem>
                          <SelectItem value="150">150 DPI</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        className="flex-1"
                        disabled={Boolean(exportingTask)}
                        onClick={async () => {
                          setExportingTask('png');
                          try {
                            await exportBoardAsPng(
                              currentProject,
                              selectedBoard,
                              assets,
                              pngDpi,
                              includeBleed,
                            );
                          } finally {
                            setExportingTask(null);
                          }
                        }}
                      >
                        <Download className="h-3.5 w-3.5" />
                        {exportingTask === 'png' ? '导出中...' : '导出 PNG'}
                      </Button>
                    </div>
                  </div>

                  {/* PDF Export */}
                  <div className="flex flex-col justify-between rounded-[6px] border border-[#e8e6de] bg-[#fbfaf7] p-3.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#252923]">
                          <FileText className="h-4 w-4 text-[#c85f34]" />
                          PDF 展板合并导出
                        </span>
                        <Badge variant="outline">
                          {currentProject.boards.length} 页
                        </Badge>
                      </div>
                      <p className="text-[11px] text-[#6d7169]">
                        按真实物理毫米尺寸生成单页或全系列合并 PDF（含 200 DPI 高清页与可选出血裁切线，零中文乱码）。
                      </p>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        disabled={Boolean(exportingTask)}
                        onClick={async () => {
                          setExportingTask('pdf-single');
                          try {
                            await exportBoardsAsPdf(
                              currentProject,
                              [selectedBoard],
                              assets,
                              200,
                              includeBleed,
                            );
                          } finally {
                            setExportingTask(null);
                          }
                        }}
                      >
                        导出当前页
                      </Button>
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={Boolean(exportingTask)}
                        onClick={async () => {
                          setExportingTask('pdf-all');
                          try {
                            await exportBoardsAsPdf(
                              currentProject,
                              currentProject.boards,
                              assets,
                              200,
                              includeBleed,
                            );
                          } finally {
                            setExportingTask(null);
                          }
                        }}
                      >
                        {exportingTask === 'pdf-all' ? '生成中...' : '合并导出全部'}
                      </Button>
                    </div>
                  </div>

                  {/* Dual JSON Export */}
                  <div className="flex flex-col justify-between rounded-[6px] border border-[#e8e6de] bg-[#fbfaf7] p-3.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#252923]">
                          <FileCode2 className="h-4 w-4 text-[#c85f34]" />
                          双格式 JSON 配置
                        </span>
                        <Badge variant="outline">Zod v2</Badge>
                      </div>
                      <p className="text-[11px] text-[#6d7169]">
                        「完整工程」打包嵌入素材可再次导入编辑；「布局蓝图」剥离图片仅存标准化样式与坐标参数。
                      </p>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        onClick={() => exportProjectJson(currentProject, assets)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        完整工程
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() =>
                          exportLayoutBlueprintJson(currentProject, selectedBoard)
                        }
                      >
                        布局蓝图
                      </Button>
                    </div>
                  </div>

                  {/* Batch Series ZIP Export */}
                  <div className="flex flex-col justify-between rounded-[6px] border border-[#e8e6de] bg-[#fbfaf7] p-3.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#252923]">
                          <FolderArchive className="h-4 w-4 text-[#c85f34]" />
                          系列展板一键打包 (ZIP)
                        </span>
                        <Badge variant="success">批量交付</Badge>
                      </div>
                      <p className="text-[11px] text-[#6d7169]">
                        打包全部 {currentProject.boards.length} 页 300 DPI PNG、对应 AI 提示词 TXT、布局蓝图与完整工程 JSON。
                      </p>
                    </div>
                    <Button
                      className="mt-3 w-full"
                      disabled={Boolean(exportingTask)}
                      onClick={async () => {
                        setExportingTask('zip');
                        try {
                          await exportSeriesBatchZip(
                            currentProject,
                            currentProject.boards,
                            assets,
                            300,
                            includeBleed,
                          );
                        } finally {
                          setExportingTask(null);
                        }
                      }}
                    >
                      <FolderArchive className="h-3.5 w-3.5" />
                      {exportingTask === 'zip'
                        ? '正在打包系列交付包...'
                        : `批量导出全部 (${currentProject.boards.length} 页 ZIP)`}
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="prompt" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[#e8e6de] bg-[#fbfaf7] px-3 py-2">
                  <div className="text-[11px] text-[#5a5f56]">
                    已同步画布实时数据：{selectedBoard.modules.filter((m) => m.visible).length} 个可见模块 ·{' '}
                    {selectedBoard.widthMm}×{selectedBoard.heightMm}mm
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() =>
                        void copyText('full', compiledPrompt.fullPrompt)
                      }
                    >
                      {copiedKey === 'full' ? (
                        <Check className="h-3 w-3 text-[#4b6657]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedKey === 'full' ? '已复制' : '复制全量指令'}
                    </Button>
                    <Button
                      size="xs"
                      onClick={() =>
                        exportBoardPromptTxt(currentProject, selectedBoard, assets)
                      }
                    >
                      <Download className="h-3 w-3" />
                      导出 TXT
                    </Button>
                  </div>
                </div>

                <Tabs defaultValue="full" className="space-y-2.5">
                  <TabsList className="flex-wrap">
                    <TabsTrigger value="full">中文全量指令</TabsTrigger>
                    <TabsTrigger value="mj">Midjourney / Niji</TabsTrigger>
                    <TabsTrigger value="flux">Flux / SD 区域</TabsTrigger>
                    <TabsTrigger value="json">结构化 JSON</TabsTrigger>
                    <TabsTrigger value="modules">
                      分模块 ({compiledPrompt.modulePrompts.length})
                    </TabsTrigger>
                    <TabsTrigger value="negative">负面约束</TabsTrigger>
                  </TabsList>

                  <TabsContent value="full">
                    <pre className="max-h-[380px] overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[#e8e6de] bg-[#fbfaf7] p-3 font-mono text-[11px] leading-relaxed text-[#252923]">
                      {compiledPrompt.fullPrompt}
                    </pre>
                  </TabsContent>

                  <TabsContent value="mj">
                    <div className="space-y-2">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() =>
                          void copyText('mj', compiledPrompt.midjourneyPrompt)
                        }
                      >
                        <Copy className="h-3 w-3" />
                        {copiedKey === 'mj' ? '已复制 MJ 指令' : '复制 MJ / Niji 指令'}
                      </Button>
                      <pre className="max-h-[360px] overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[#e8e6de] bg-[#fbfaf7] p-3 font-mono text-[11px] leading-relaxed text-[#252923]">
                        {compiledPrompt.midjourneyPrompt}
                      </pre>
                    </div>
                  </TabsContent>

                  <TabsContent value="flux">
                    <div className="space-y-2">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() =>
                          void copyText('flux', compiledPrompt.fluxPrompt)
                        }
                      >
                        <Copy className="h-3 w-3" />
                        {copiedKey === 'flux' ? '已复制 Flux 区域指令' : '复制 Flux 区域指令'}
                      </Button>
                      <pre className="max-h-[360px] overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[#e8e6de] bg-[#fbfaf7] p-3 font-mono text-[11px] leading-relaxed text-[#252923]">
                        {compiledPrompt.fluxPrompt}
                      </pre>
                    </div>
                  </TabsContent>

                  <TabsContent value="json">
                    <div className="space-y-2">
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() =>
                          void copyText('json', compiledPrompt.structuredJsonPrompt)
                        }
                      >
                        <Copy className="h-3 w-3" />
                        {copiedKey === 'json' ? '已复制 JSON Prompt' : '复制 JSON Prompt'}
                      </Button>
                      <pre className="max-h-[360px] overflow-y-auto whitespace-pre-wrap rounded-[6px] border border-[#e8e6de] bg-[#fbfaf7] p-3 font-mono text-[11px] leading-relaxed text-[#252923]">
                        {compiledPrompt.structuredJsonPrompt}
                      </pre>
                    </div>
                  </TabsContent>

                  <TabsContent value="modules">
                    <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
                      {compiledPrompt.modulePrompts.map((mp) => (
                        <div
                          key={mp.moduleId}
                          className="rounded-[6px] border border-[#e8e6de] bg-[#fbfaf7] p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#252923]">
                              {mp.moduleName}
                            </span>
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => void copyText(mp.moduleId, mp.prompt)}
                            >
                              {copiedKey === mp.moduleId ? (
                                <Check className="h-3 w-3 text-[#4b6657]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              复制
                            </Button>
                          </div>
                          <pre className="mt-1.5 whitespace-pre-wrap font-mono text-[10.5px] leading-relaxed text-[#5a5f56]">
                            {mp.prompt}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </TabsContent>

                  <TabsContent value="negative">
                    <div className="space-y-2 rounded-[6px] border border-[#e8e6de] bg-[#fbfaf7] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#252923]">
                          负面约束（Negative Prompt）
                        </span>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() =>
                            void copyText('neg', compiledPrompt.negativePrompt)
                          }
                        >
                          {copiedKey === 'neg' ? (
                            <Check className="h-3 w-3 text-[#4b6657]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          复制负面词
                        </Button>
                      </div>
                      <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#5a5f56]">
                        {compiledPrompt.negativePrompt}
                      </pre>
                    </div>
                  </TabsContent>
                </Tabs>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}
