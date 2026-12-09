import { Download, ImagePlus } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { downloadOriginalImage, exportFinishedBoardPdf, renderBoardToDataUrl, triggerBlobDownload } from '@/engine/export';
import { buildRepairPrompt, checkFinishedBoard, GENERATION_IMAGE_TYPES, readGenerationImage } from '@/engine/generation';
import type { Board } from '@/schemas/board';
import type { Asset, Project } from '@/schemas/project';
import { useProjectStore } from '@/store/projectStore';

interface FinishedBoardPanelProps {
  project: Project;
  board: Board;
  assets: Asset[];
  referenceUrl?: string;
}

export function FinishedBoardPanel({ project, board, assets, referenceUrl }: FinishedBoardPanelProps) {
  const addAsset = useProjectStore((state) => state.addAsset);
  const input = useRef<HTMLInputElement>(null);
  const [versionId, setVersionId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [section, setSection] = useState('');
  const [issue, setIssue] = useState('');
  const [comparison, setComparison] = useState<string | null>();
  const versions = assets
    .filter((asset) => asset.finishedBoardId === board.id && asset.projectId === project.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  const result = versions.find((asset) => asset.id === versionId) ?? versions[0];
  const hasResult = Boolean(result);

  useEffect(() => {
    if (referenceUrl || !hasResult) return;
    let cancelled = false;
    void renderBoardToDataUrl(board, project.theme, 72, 'image/png', assets, { layoutOnly: true, project })
      .then((url) => { if (!cancelled) setComparison(url); })
      .catch(() => { if (!cancelled) setComparison(null); });
    return () => { cancelled = true; };
  }, [assets, board, hasResult, project, referenceUrl]);

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setUploading(true);
    setMessage('');
    setNotice('');
    try {
      const image = await readGenerationImage(file);
      if (useProjectStore.getState().currentProject?.id !== project.id) return;
      const saved = await addAsset({ ...image, finishedBoardId: board.id });
      if (!saved) throw new Error('这张展板已关闭，请重新打开后上传。');
      setVersionId(saved.id);
      setNotice('成品已保存到当前展板。');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : '成品上传失败，请重试。');
    } finally {
      setUploading(false);
    }
  };

  const savePdf = async (image: Asset) => {
    setMessage('');
    setExporting(true);
    try {
      await exportFinishedBoardPdf(board, image);
    } catch {
      setMessage('成品 PDF 导出失败，可先下载原图。');
    } finally {
      setExporting(false);
    }
  };

  const repair = section.trim() && issue.trim() ? buildRepairPrompt(board, section, issue) : '';
  const copyRepair = async () => {
    if (!repair) return;
    setMessage('');
    setNotice('');
    try {
      await navigator.clipboard.writeText(repair);
      setNotice('返修提示词已复制。');
    } catch {
      setMessage('复制失败，请下载返修 TXT。');
    }
  };

  const quality = result ? checkFinishedBoard(board, result) : undefined;
  const reference = referenceUrl || comparison;
  const referenceLabelId = `result-reference-${board.id}`;
  return (
    <section id="finished-board" aria-labelledby={`finished-title-${board.id}`}
      className="scroll-mt-4 rounded-xl border border-[var(--border-default)] bg-[var(--surface-raised)] p-3.5 shadow-xs lg:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 id={`finished-title-${board.id}`} className="text-lg font-semibold">成品验收</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">上传生图结果，对照版式并检查成品尺寸。</p>
        </div>
        <input ref={input} type="file" accept={GENERATION_IMAGE_TYPES} aria-label="选择成品图文件" className="sr-only"
          tabIndex={-1} onChange={(event) => void upload(event)} disabled={uploading} />
        <Button variant="outline" disabled={uploading} onClick={() => input.current?.click()}>
          <ImagePlus className="size-4" aria-hidden="true" />
          {uploading ? '正在保存成品' : result ? '上传新版本' : '上传成品图'}
        </Button>
      </div>

      {(message || notice) && (
        <p role={message ? 'alert' : 'status'} className={`mt-3 text-sm ${message ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>
          {message || notice}
        </p>
      )}

      {result && quality && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <figure aria-labelledby={referenceLabelId} className="min-w-0">
              <figcaption id={referenceLabelId} className="mb-1.5 text-xs font-medium">版式参考</figcaption>
              <div className="flex h-[clamp(210px,44vh,370px)] items-center justify-center rounded-lg bg-[var(--surface-canvas)] p-2">
                {reference ? <img src={reference} alt="成品对照版式" className="max-h-full max-w-full object-contain shadow-sm" />
                  : <span className="text-xs text-[var(--text-muted)]">
                    {comparison === null ? '版式预览加载失败' : '正在准备版式预览'}
                  </span>}
              </div>
            </figure>
            <figure className="min-w-0">
              <figcaption className="mb-1.5 text-xs font-medium">回传成品</figcaption>
              <div className="flex h-[clamp(210px,44vh,370px)] items-center justify-center rounded-lg bg-[var(--surface-canvas)] p-2">
                <img src={result.dataUrl} alt={result.name} className="max-h-full max-w-full object-contain shadow-sm" />
              </div>
            </figure>
          </div>

          <div className="grid gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-3 text-sm sm:grid-cols-2">
            <div>
              <p className={quality.ratioMatches ? 'font-medium' : 'font-medium text-[var(--danger)]'}>
                {quality.ratioMatches ? '画幅比例相符' : `画幅比例偏差 ${quality.ratioDifference}%`}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">目标尺寸 {board.widthMm} × {board.heightMm} mm</p>
            </div>
            <div>
              <p className={quality.meetsResolution ? 'font-medium' : 'font-medium text-[var(--danger)]'}>
                {quality.meetsResolution ? `达到 ${board.dpi} DPI 目标` : `实际约 ${quality.effectiveDpi} DPI，低于 ${board.dpi} DPI 目标`}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                原图 {result.width} × {result.height} px，目标 {quality.targetWidth} × {quality.targetHeight} px
              </p>
            </div>
            <p className="text-xs text-[var(--text-secondary)] sm:col-span-2">请对照核对分区与裁边、角色一致性和指定文案。</p>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <label className="grid min-w-0 flex-1 gap-1.5 text-xs font-medium">
              成品版本
              <select value={result.id} onChange={(event) => setVersionId(event.target.value)}
                className="h-9 w-full rounded-md border border-[var(--border-default)] bg-[var(--surface-raised)] px-2 text-sm sm:max-w-[320px]">
                {versions.map((asset, index) => (
                  <option key={asset.id} value={asset.id}>版本 {versions.length - index} · {asset.name}</option>
                ))}
              </select>
            </label>
            <Button variant="outline" onClick={() => downloadOriginalImage(result)}>
              <Download className="size-4" aria-hidden="true" />下载原图
            </Button>
            <Button disabled={exporting} onClick={() => void savePdf(result)}>
              {exporting ? '正在导出' : '导出成品 PDF'}
            </Button>
          </div>

          <details className="rounded-lg border border-[var(--border-subtle)] px-3 py-2.5">
            <summary className="cursor-pointer text-sm font-semibold">局部返修</summary>
            <div className="mt-3 grid gap-2.5">
              <label className="grid gap-1 text-xs font-medium">
                要修的区域
                <Input list={`repair-sections-${board.id}`} value={section} onChange={(event) => setSection(event.target.value)}
                  placeholder="例如 主标题或右下角文创应用" />
                <datalist id={`repair-sections-${board.id}`}>
                  <option value="展板主标题" />
                  {board.modules.filter((mod) => mod.visible).map((mod) => <option key={mod.id} value={mod.name} />)}
                </datalist>
              </label>
              <label className="grid gap-1 text-xs font-medium">
                要怎么改
                <Textarea value={issue} onChange={(event) => setIssue(event.target.value)}
                  placeholder="例如 将主标题原样改为「苔灯邮差」" />
              </label>
              <p className="text-xs text-[var(--text-muted)]">将当前成品图与返修提示词一并发给生图工具。</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={!repair} onClick={() => void copyRepair()}>复制返修提示词</Button>
                <Button size="sm" variant="outline" disabled={!repair} onClick={() => {
                  triggerBlobDownload(new Blob([repair], { type: 'text/plain;charset=utf-8' }), '局部返修提示词.txt');
                }}>下载返修 TXT</Button>
              </div>
            </div>
          </details>
        </div>
      )}
    </section>
  );
}
