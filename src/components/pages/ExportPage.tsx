import {
  Check,
  ChevronDown,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileText,
  FolderArchive,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { FinishedBoardPanel } from '@/components/pages/FinishedBoardPanel';
import { GenerationSources } from '@/components/pages/GenerationSources';
import {
  FontStatusPanel,
  type FontCheckScope,
} from '@/components/inspector/FontStatusPanel';
import {
  ensureProjectFonts,
  type FontCheckReport,
} from '@/engine/fontCheck';
import {
  downloadOriginalImage,
  exportBoardAsPng,
  exportBoardPromptTxt,
  exportBoardsAsPdf,
  exportGenerationMaterialsZip,
  exportLayoutBlueprintJson,
  exportProjectJson,
  exportSeriesBatchZip,
  renderBoardToDataUrl,
} from '@/engine/export';
import { getCharacterReference, getLayoutReference } from '@/engine/generation';
import { buildBoardPrompt } from '@/engine/promptBuilder';
import { useProjectStore } from '@/store/projectStore';
import { mmToExportPx } from '@/utils/units';

export function ExportPage() {
  const currentProject = useProjectStore((s) => s.currentProject);
  const assets = useProjectStore((s) => s.assets);
  const [selectedBoardId, setSelectedBoardId] = useState<string>('');
  const [pngDpi, setPngDpi] = useState<150 | 300>(300);
  const [includeBleed, setIncludeBleed] = useState(false);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [previewData, setPreviewData] = useState<{
    key: string;
    url: string | null;
  } | null>(null);
  const [exportingTask, setExportingTask] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);
  const [fontState, setFontState] = useState<{
    key: string;
    report: FontCheckReport;
  } | null>(null);
  const [fontLoading, setFontLoading] = useState(false);
  const [fontScope, setFontScope] = useState<FontCheckScope>('project');
  const [exportMode, setExportMode] = useState<'layout-only' | 'full'>(
    'layout-only',
  );
  const layoutOnly = exportMode === 'layout-only';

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

  const layoutReference = selectedBoard ? getLayoutReference(selectedBoard, assets) : undefined;
  const originalPreview = layoutOnly ? layoutReference : undefined;
  const characterReference = useMemo(() => currentProject
    ? getCharacterReference(currentProject, new Map(
      assets.filter((asset) => asset.projectId === currentProject.id).map((asset) => [asset.id, asset]),
    ))
    : undefined, [currentProject, assets]);

  const previewKey =
    currentProject && selectedBoard
      ? `${currentProject.id}:${selectedBoard.id}:${currentProject.updatedAt}:${includeBleed}:${exportMode}:${previewAttempt}`
      : '';

  useEffect(() => {
    if (!currentProject || !selectedBoard || !previewKey || originalPreview) return;
    let cancelled = false;
    void renderBoardToDataUrl(
      selectedBoard,
      currentProject.theme,
      96,
      'image/png',
      assets,
      { includeBleed, layoutOnly, project: currentProject },
    ).then(
      (url) => {
        if (!cancelled) setPreviewData({ key: previewKey, url });
      },
      () => {
        if (!cancelled) setPreviewData({ key: previewKey, url: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [currentProject, selectedBoard, assets, includeBleed, layoutOnly, originalPreview, previewKey]);

  const currentPreview = originalPreview
    ? { key: previewKey, url: originalPreview.dataUrl }
    : previewData?.key === previewKey ? previewData : null;
  const renderingPreview = currentPreview === null;

  const boardCount = currentProject?.boards.length ?? 0;
  const effectiveFontScope: FontCheckScope =
    boardCount > 1 ? fontScope : 'board';
  const targetCheckBoard =
    effectiveFontScope === 'board' ? (selectedBoard ?? undefined) : undefined;

  // Load the fonts needed by the chosen scope (all boards by default in a
  // multi-board series so batch PDF/ZIP exports never hit unloaded faces).
  const fontKey =
    !layoutOnly && currentProject && selectedBoard
      ? `${currentProject.id}:${effectiveFontScope}:${selectedBoard.id}:${currentProject.updatedAt}`
      : '';

  useEffect(() => {
    if (!fontKey || !currentProject) return;
    let cancelled = false;
    void ensureProjectFonts(currentProject, targetCheckBoard).then((report) => {
      if (!cancelled) setFontState({ key: fontKey, report });
    });
    return () => {
      cancelled = true;
    };
  }, [fontKey, currentProject, targetCheckBoard]);

  const fontReport = fontState?.key === fontKey ? fontState.report : null;
  const fontChecking = Boolean(fontKey) && fontReport === null;

  const handleLoadFonts = async () => {
    if (!currentProject) return;
    setFontLoading(true);
    try {
      const report = await ensureProjectFonts(currentProject, targetCheckBoard);
      setFontState({ key: fontKey, report });
    } finally {
      setFontLoading(false);
    }
  };

  const compiledPrompt = useMemo(() => {
    if (!currentProject || !selectedBoard) return null;
    return buildBoardPrompt(currentProject, selectedBoard, { assets });
  }, [currentProject, selectedBoard, assets]);

  if (!currentProject || !selectedBoard || !compiledPrompt) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--surface-page)] text-xs text-[var(--text-muted)]">
        暂无可导出的项目，请先创建或打开一个展板项目。
      </div>
    );
  }

  const copyPrompt = async () => {
    setFeedback(null);
    try {
      await navigator.clipboard.writeText(compiledPrompt.fullPrompt);
      setCopiedPrompt(compiledPrompt.fullPrompt);
    } catch {
      setCopiedPrompt(null);
      setFeedback({ message: '复制失败。可使用「导出 TXT」下载提示词。', error: true });
    }
  };

  const download = async (task: string, label: string, action: () => void | Promise<void>) => {
    setExportingTask(task);
    setFeedback(null);
    try {
      await action();
      setFeedback({ message: `${label}已开始下载。` });
    } catch {
      setFeedback({ message: `${label}下载失败，请重试。`, error: true });
    } finally {
      setExportingTask(null);
    }
  };

  const promptCopied = copiedPrompt === compiledPrompt.fullPrompt;
  const bleedDelta = includeBleed ? selectedBoard.bleedMm * 2 : 0;
  const pxW = mmToExportPx(selectedBoard.widthMm + bleedDelta, pngDpi);
  const pxH = mmToExportPx(selectedBoard.heightMm + bleedDelta, pngDpi);

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden bg-[var(--surface-page)]">
      <div className="mx-auto max-w-[1240px] space-y-4 px-4 py-5 sm:px-5 lg:space-y-5 lg:px-8 lg:py-7">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-[27px] font-semibold leading-tight tracking-[-0.035em]">导出中心</h1>
            <p className="mt-1 truncate text-sm text-[var(--text-muted)]" title={currentProject.name}>
              {currentProject.name}
            </p>
          </div>
          <div className="grid min-w-0 gap-1 max-[479px]:w-full min-[480px]:w-[260px]">
            <label htmlFor="export-board" className="sr-only text-xs font-medium text-[var(--text-secondary)] min-[480px]:not-sr-only">
              选择展板
            </label>
            <Select value={selectedBoard.id} onValueChange={setSelectedBoardId}>
              <SelectTrigger id="export-board" className="h-9 rounded-md">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {currentProject.boards.map((board) => (
                  <SelectItem key={board.id} value={board.id}>
                    {board.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </header>

        {feedback && (
          <p
            role={feedback.error ? 'alert' : 'status'}
            className={feedback.error
              ? 'rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]'
              : 'rounded-lg border border-[var(--success-border)] bg-[var(--success-soft)] px-3 py-2 text-sm text-[var(--success)]'}
          >
            {feedback.message}
          </p>
        )}

        <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-5">
          <section
            aria-labelledby="export-preview-title"
            className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--surface-raised)] shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 lg:px-4">
              <h2 id="export-preview-title" className="text-lg font-semibold">展板预览</h2>
              <div
                role="group"
                aria-label="图片和 PDF 的输出内容"
                className="inline-flex rounded-md bg-[var(--surface-canvas)] p-0.5"
              >
                {([
                  ['layout-only', layoutReference ? '外部版式参考图' : '灰度排版参考图'],
                  ['full', '当前画布'],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={exportMode === mode}
                    onClick={() => setExportMode(mode)}
                    className="cursor-pointer rounded-sm px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] aria-pressed:bg-[var(--surface-raised)] aria-pressed:text-[var(--accent-text)] aria-pressed:shadow-xs [@media(pointer:coarse)]:min-h-[36px]"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="canvas-drafting-mat flex h-[clamp(156px,24dvh,218px)] items-center justify-center border-y border-[var(--border-subtle)] p-3.5 sm:h-[clamp(250px,49dvh,510px)] lg:p-5"
              aria-busy={renderingPreview}
            >
              {renderingPreview ? (
                <div role="status" className="flex items-center gap-2 rounded-md bg-[var(--surface-raised)] px-3 py-2 text-xs text-[var(--text-muted)]">
                  <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
                  正在渲染预览
                </div>
              ) : currentPreview?.url ? (
                <img
                  src={currentPreview.url}
                  alt={selectedBoard.title}
                  className="max-h-full max-w-full rounded-sm bg-white object-contain shadow-md ring-1 ring-black/5"
                />
              ) : (
                <div className="grid justify-items-center gap-2 rounded-lg bg-[var(--surface-raised)] p-3 text-sm">
                  <p>预览加载失败</p>
                  <Button variant="outline" size="sm" onClick={() => setPreviewAttempt((attempt) => attempt + 1)}>
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    重新预览
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-2.5 px-3.5 py-3 lg:px-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="studio-tabular text-xs text-[var(--text-muted)]">
                  {originalPreview
                    ? `参考原图 · ${originalPreview.width} × ${originalPreview.height} 像素`
                    : `${selectedBoard.widthMm + bleedDelta} × ${selectedBoard.heightMm + bleedDelta} 毫米 · ${pxW} × ${pxH} 像素`}
                </p>
                {!originalPreview && selectedBoard.bleedMm > 0 && (
                  <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    加 {selectedBoard.bleedMm}mm 出血
                    <Switch checked={includeBleed} onCheckedChange={setIncludeBleed} />
                  </label>
                )}
              </div>
              <div className="flex min-w-0 gap-2">
                {!originalPreview && <Select value={String(pngDpi)} onValueChange={(value) => setPngDpi(Number(value) as 150 | 300)}>
                  <SelectTrigger aria-label="PNG 分辨率" className="h-9 w-[93px] shrink-0 rounded-md">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="300">300 DPI</SelectItem>
                    <SelectItem value="150">150 DPI</SelectItem>
                  </SelectContent>
                </Select>}
                <Button
                  size="lg"
                  variant="outline"
                  className="flex-1"
                  disabled={Boolean(exportingTask)}
                  onClick={() => void download('png', originalPreview ? '参考原图' : 'PNG ', () =>
                    originalPreview
                      ? downloadOriginalImage(originalPreview)
                      : exportBoardAsPng(currentProject, selectedBoard, assets, pngDpi, includeBleed, layoutOnly),
                  )}
                >
                  <Download className="size-4 shrink-0" aria-hidden="true" />
                  {exportingTask === 'png' ? '正在下载' : originalPreview ? '下载参考原图' : layoutOnly ? '下载参考图 PNG' : '下载画布 PNG'}
                </Button>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="finished-prompt-title"
            className="min-w-0 rounded-xl border border-[var(--border-default)] bg-[var(--surface-raised)] p-3.5 shadow-xs lg:p-4"
          >
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <FileText className="size-5" aria-hidden="true" />
              </span>
              <h2 id="finished-prompt-title" className="text-lg font-semibold">AI 成品提示词</h2>
            </div>
            <GenerationSources key={selectedBoard.id} board={selectedBoard} layout={layoutReference} character={characterReference} />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="lg"
                className="min-w-0 flex-1"
                disabled={Boolean(exportingTask)}
                onClick={() => void download('materials', '生图材料', () =>
                  exportGenerationMaterialsZip(currentProject, selectedBoard, assets),
                )}
              >
                <FolderArchive className="size-4" aria-hidden="true" />
                {exportingTask === 'materials' ? '正在准备材料' : '下载生图材料'}
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => void copyPrompt()}
              >
                {promptCopied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                <span aria-live="polite">{promptCopied ? '已复制' : '复制提示词'}</span>
              </Button>
              <Button
                variant="outline"
                size="lg"
                disabled={Boolean(exportingTask)}
                onClick={() => void download('txt', 'TXT ', () => exportBoardPromptTxt(currentProject, selectedBoard, assets))}
              >
                <Download className="size-4" aria-hidden="true" />
                导出 TXT
              </Button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              解压后，将提示词和图片一起发给豆包等生图工具。
            </p>
            <div
              role="region"
              aria-label="成品提示词正文"
              tabIndex={0}
              className="mt-3 max-h-[220px] overflow-y-auto overscroll-contain whitespace-pre-wrap break-words rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-3 text-[13px] leading-[1.75] text-[var(--text-primary)] sm:max-h-[clamp(230px,38dvh,400px)]"
            >
              {compiledPrompt.fullPrompt}
            </div>
          </section>
        </div>

        <FinishedBoardPanel
          key={selectedBoard.id}
          project={currentProject}
          board={selectedBoard}
          assets={assets}
          referenceUrl={layoutReference?.dataUrl ?? (layoutOnly && !includeBleed ? currentPreview?.url ?? undefined : undefined)}
        />

        {!layoutOnly && (
          <FontStatusPanel
            report={fontReport}
            checking={fontChecking}
            loading={fontLoading}
            onLoadFonts={() => void handleLoadFonts()}
            scope={effectiveFontScope}
            boardCount={boardCount}
            onScopeChange={setFontScope}
          />
        )}

        <details className="group overflow-hidden rounded-xl border border-[var(--border-default)] bg-[var(--surface-raised)] shadow-xs">
          <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3.5 py-3 transition-colors hover:bg-[var(--surface-panel)] lg:px-4 [&::-webkit-details-marker]:hidden">
            <FolderArchive className="size-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            <span className="font-semibold">更多导出</span>
            <span className="min-w-0 text-xs text-[var(--text-muted)]">PDF、ZIP、JSON</span>
            <ChevronDown className="ml-auto size-4 shrink-0 text-[var(--text-muted)] transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="grid divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            <section className="flex min-w-0 flex-col gap-2.5 px-3.5 py-3 lg:px-4">
              <div className="flex items-center gap-2">
                <FileImage className="size-4 text-[var(--text-muted)]" aria-hidden="true" />
                <h3 className="font-semibold">展板 PDF</h3>
              </div>
              <p className="flex-1 text-xs text-[var(--text-muted)]">
                按展板实际尺寸导出。画布以 200 DPI 渲染，外部参考图采用原始像素。
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={Boolean(exportingTask)}
                  onClick={() => void download('pdf-page', 'PDF ', () =>
                    exportBoardsAsPdf(currentProject, [selectedBoard], assets, 200, includeBleed, layoutOnly),
                  )}
                >
                  {exportingTask === 'pdf-page' ? '正在生成当前页' : boardCount > 1 ? '当前页 PDF' : '下载 PDF'}
                </Button>
                {boardCount > 1 && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={Boolean(exportingTask)}
                    onClick={() => void download('pdf-series', 'PDF ', () =>
                      exportBoardsAsPdf(currentProject, currentProject.boards, assets, 200, includeBleed, layoutOnly),
                    )}
                  >
                    {exportingTask === 'pdf-series' ? '正在合并 PDF' : '合并全部页'}
                  </Button>
                )}
              </div>
            </section>

            <section className="flex min-w-0 flex-col gap-2.5 px-3.5 py-3 lg:px-4">
              <div className="flex items-center gap-2">
                <FolderArchive className="size-4 text-[var(--text-muted)]" aria-hidden="true" />
                <h3 className="font-semibold">系列 ZIP</h3>
              </div>
              <p className="flex-1 text-xs text-[var(--text-muted)]">
                全部 {boardCount} 页的{layoutOnly ? '参考图' : '画布图片'}、成品提示词和布局蓝图
                {layoutOnly ? '。' : '，附工程备份。'}
              </p>
              <div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={Boolean(exportingTask)}
                  onClick={() => void download('zip', 'ZIP ', () =>
                    exportSeriesBatchZip(currentProject, currentProject.boards, assets, 300, includeBleed, layoutOnly),
                  )}
                >
                  {exportingTask === 'zip' ? '正在打包 ZIP' : '下载系列 ZIP'}
                </Button>
              </div>
            </section>

            <section className="flex min-w-0 flex-col gap-2.5 px-3.5 py-3 lg:px-4">
              <div className="flex items-center gap-2">
                <FileCode2 className="size-4 text-[var(--text-muted)]" aria-hidden="true" />
                <h3 className="font-semibold">工程 JSON</h3>
              </div>
              <p className="flex-1 text-xs text-[var(--text-muted)]">完整工程可再次导入。布局蓝图记录当前页的布局参数。</p>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={Boolean(exportingTask)}
                  onClick={() => void download('project', '工程文件', () => exportProjectJson(currentProject, assets))}
                >
                  完整工程
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={Boolean(exportingTask)}
                  onClick={() => void download('blueprint', '布局蓝图', () => exportLayoutBlueprintJson(currentProject, selectedBoard))}
                >
                  布局蓝图
                </Button>
              </div>
            </section>
          </div>
        </details>
      </div>
    </div>
  );
}
