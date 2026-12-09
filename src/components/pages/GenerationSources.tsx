import { useState, type ChangeEvent } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { GENERATION_IMAGE_TYPES, readGenerationImage } from '@/engine/generation';
import type { Board } from '@/schemas/board';
import type { Asset } from '@/schemas/project';
import { useProjectStore } from '@/store/projectStore';

export function GenerationSources({
  board,
  layout,
  character,
}: {
  board: Board;
  layout?: Asset;
  character?: Asset;
}) {
  const addAsset = useProjectStore((state) => state.addAsset);
  const setMasterAsset = useProjectStore((state) => state.setMasterAsset);
  const updateInputs = useProjectStore((state) => state.updateBoardGenerationInputs);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const upload = async (event: ChangeEvent<HTMLInputElement>, type: 'reference' | 'master') => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const image = await readGenerationImage(file);
      if (useProjectStore.getState().currentProject?.id !== board.projectId) return;
      const asset = await addAsset({ ...image, category: type === 'master' ? 'general' : 'reference' });
      if (!asset) throw new Error('素材保存失败，请重试。');
      if (type === 'reference') {
        updateInputs(board.projectId, board.id, { layoutReferenceAssetId: asset.id });
      } else if (useProjectStore.getState().currentProject?.id === board.projectId) {
        await setMasterAsset(asset.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '素材上传失败，请重试。');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-panel)] px-3 py-2.5">
      <dl className="space-y-1.5 text-xs">
        <div className="flex gap-2">
          <dt className="shrink-0 font-medium">版式参考</dt>
          <dd className="min-w-0 truncate text-[var(--text-secondary)]" title={layout?.name}>
            {layout?.name ?? '当前画布的灰度排版图'}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 font-medium">角色参考</dt>
          <dd className="min-w-0 truncate text-[var(--text-secondary)]" title={character?.name}>
            {character?.name ?? '随已有要求由模型创作'}
          </dd>
        </div>
      </dl>
      <details className="mt-2.5 border-t border-[var(--border-subtle)] pt-2">
        <summary className="cursor-pointer text-xs font-medium">调整生图素材</summary>
        <div className="mt-2.5 space-y-2.5">
          <label className="grid gap-1 text-xs font-medium">
            上传版式参考图
            <Input type="file" accept={GENERATION_IMAGE_TYPES} disabled={uploading} onChange={(event) => void upload(event, 'reference')} />
          </label>
          {layout && (
            <button type="button" className="text-xs text-[var(--accent-text)] hover:underline"
              onClick={() => updateInputs(board.projectId, board.id, { layoutReferenceAssetId: undefined })}>
              使用画布排版
            </button>
          )}
          <label className="grid gap-1 text-xs font-medium">
            上传角色参考图
            <Input type="file" accept={GENERATION_IMAGE_TYPES} disabled={uploading} onChange={(event) => void upload(event, 'master')} />
          </label>
          <label className="grid gap-1 text-xs font-medium">
            上板文案（选填）
            <Textarea key={board.generationCopy ?? ''} defaultValue={board.generationCopy ?? ''}
              placeholder="加入需要原样保留的正式文案"
              onBlur={(event) => {
                const value = event.target.value.trim() || undefined;
                if (value !== board.generationCopy) updateInputs(board.projectId, board.id, { generationCopy: value });
              }} />
          </label>
        </div>
      </details>
      {uploading && <p role="status" className="mt-2 text-xs text-[var(--text-muted)]">正在保存素材</p>}
      {error && <p role="alert" className="mt-2 text-xs text-[var(--danger)]">{error}</p>}
    </div>
  );
}
