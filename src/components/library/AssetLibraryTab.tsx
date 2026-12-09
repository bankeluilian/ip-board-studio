import { useDraggable } from '@dnd-kit/core';
import {
  Lock,
  Palette,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Asset, AssetCategory } from '@/schemas/project';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';
import { readImageFileAsDataUrl } from '@/utils/image';

const ASSET_TAG_LABELS: Array<{ id: AssetCategory | 'all'; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'master', label: 'IP母版' },
  { id: 'turnaround', label: '三视图' },
  { id: 'expression', label: '表情动作' },
  { id: 'pattern', label: '文化纹样' },
  { id: 'merchandise', label: '文创样机' },
  { id: 'reference', label: '参考风格' },
  { id: 'general', label: '通用' },
];

function DraggableAssetCard({
  asset,
  isMaster,
  onInsert,
  onToggleMaster,
  onExtractPalette,
  onUpdateTag,
  onDelete,
}: {
  asset: Asset;
  isMaster: boolean;
  onInsert: (asset: Asset) => void;
  onToggleMaster: (assetId: string) => void;
  onExtractPalette: (assetId: string) => void;
  onUpdateTag: (assetId: string, cat: AssetCategory) => void;
  onDelete: (assetId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `asset:${asset.id}`,
    data: { type: 'asset-item', asset },
  });

  return (
    <div
      ref={setNodeRef}
      className={`group rounded-[6px] border p-2 transition-colors ${
        isMaster
          ? 'border-[var(--accent)] bg-[var(--accent-soft)]/45'
          : 'border-[var(--border-default)] bg-[var(--surface-raised)] hover:border-[var(--accent-border)]'
      } ${isDragging ? 'opacity-45' : ''}`}
    >
      <div className="flex items-start gap-2">
        <div
          {...listeners}
          {...attributes}
          className="h-12 w-12 shrink-0 cursor-grab overflow-hidden rounded-[4px] border border-[var(--border-default)] bg-[var(--surface-sunken)] active:cursor-grabbing"
          title="拖拽此素材到画布或指定图片槽"
        >
          <img
            src={asset.dataUrl}
            alt={asset.name}
            className="h-full w-full object-contain"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-[12px] font-semibold text-[var(--text-primary)]">
              {asset.name}
            </span>
            {isMaster && (
              <Badge variant="accent" className="shrink-0 text-[11px]">
                <ShieldCheck className="h-2.5 w-2.5" />
                锁定母版
              </Badge>
            )}
          </div>
          <div className="text-[12px] text-[var(--text-muted)] studio-tabular">
            {asset.width} × {asset.height} px
          </div>
          <Select
            value={asset.category}
            onValueChange={(v) => onUpdateTag(asset.id, v as AssetCategory)}
          >
            <SelectTrigger className="h-5 w-24 border-[var(--border-default)] bg-white px-1.5 text-[12px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ASSET_TAG_LABELS.filter((t) => t.id !== 'all').map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-[var(--surface-sunken)] pt-1.5">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => onInsert(asset)}
            title="插入到画布或当前选中图槽"
          >
            <Plus className="h-3 w-3" /> 插入
          </Button>
          <Button
            type="button"
            variant={isMaster ? 'secondary' : 'ghost'}
            size="xs"
            onClick={() => onToggleMaster(asset.id)}
            title={isMaster ? '解除母版锁定' : '设为已锁定 IP 母版参考'}
          >
            {isMaster ? (
              <Lock className="h-3 w-3 text-[var(--accent)]" />
            ) : (
              <Unlock className="h-3 w-3" />
            )}
            母版
          </Button>
          {isMaster && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => onExtractPalette(asset.id)}
              title="从母版图提取主辅配色并同步色板"
            >
              <Palette className="h-3 w-3 text-[var(--accent)]" />
              提色
            </Button>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onDelete(asset.id)}
          title="移除素材"
        >
          <Trash2 className="h-3 w-3 text-[var(--danger)]" />
        </Button>
      </div>
    </div>
  );
}

export function AssetLibraryTab() {
  const currentProject = useProjectStore((s) => s.currentProject);
  const assets = useProjectStore((s) => s.assets);
  const addAsset = useProjectStore((s) => s.addAsset);
  const updateAssetTag = useProjectStore((s) => s.updateAssetTag);
  const setMasterAsset = useProjectStore((s) => s.setMasterAsset);
  const extractPaletteFromMaster = useProjectStore(
    (s) => s.extractPaletteFromMaster,
  );
  const removeAsset = useProjectStore((s) => s.removeAsset);
  const addModuleFromDefinition = useProjectStore(
    (s) => s.addModuleFromDefinition,
  );
  const updateModuleSlot = useProjectStore((s) => s.updateModuleSlot);

  const selectedModuleIds = useEditorStore((s) => s.selectedModuleIds);
  const activeSlotId = useEditorStore((s) => s.activeSlotId);
  const selectModules = useEditorStore((s) => s.selectModules);
  const setActiveSlotId = useEditorStore((s) => s.setActiveSlotId);

  const [tagFilter, setTagFilter] = useState<AssetCategory | 'all'>('all');
  const [uploadTag, setUploadTag] = useState<AssetCategory>('general');
  const [paletteNotice, setPaletteNotice] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    return assets.filter((asset) => !asset.finishedBoardId && (tagFilter === 'all' || asset.category === tagFilter));
  }, [assets, tagFilter]);

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) =>
      f.type.startsWith('image/'),
    );
    e.target.value = '';
    for (const file of files) {
      const parsed = await readImageFileAsDataUrl(file);
      await addAsset({
        name: file.name,
        category: uploadTag,
        mimeType: parsed.mimeType,
        width: parsed.width,
        height: parsed.height,
        dataUrl: parsed.dataUrl,
      });
    }
  };

  const handleInsertAsset = (asset: Asset) => {
    if (!currentProject) return;
    const board =
      currentProject.boards.find(
        (b) => b.id === currentProject.activeBoardId,
      ) ?? currentProject.boards[0];

    // If a module with an image slot is currently selected, bind into activeSlotId or first image slot
    if (board && selectedModuleIds.length === 1) {
      const targetMod = board.modules.find(
        (m) => m.id === selectedModuleIds[0] && !m.locked,
      );
      const targetSlot =
        targetMod?.slots.find(
          (s) => s.id === activeSlotId && s.type === 'image',
        ) ?? targetMod?.slots.find((s) => s.type === 'image');
      if (targetMod && targetSlot) {
        updateModuleSlot(targetMod.id, targetSlot.id, { assetId: asset.id });
        setActiveSlotId(targetSlot.id);
        return;
      }
    }

    const created = addModuleFromDefinition('custom_image');
    if (created) {
      const slot = created.slots.find((s) => s.type === 'image');
      if (slot) {
        updateModuleSlot(created.id, slot.id, { assetId: asset.id });
        setActiveSlotId(slot.id);
      }
      selectModules([created.id]);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleBatchUpload}
      />

      <div className="shrink-0 space-y-2 border-b border-[var(--border-default)] bg-[var(--surface-panel)] p-2.5">
        <div className="flex items-center gap-1.5">
          <Select
            value={uploadTag}
            onValueChange={(v) => setUploadTag(v as AssetCategory)}
          >
            <SelectTrigger className="h-7 w-24 bg-[var(--surface-raised)] text-[12px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ASSET_TAG_LABELS.filter((t) => t.id !== 'all').map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            className="h-7 flex-1"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            批量上传图片
          </Button>
        </div>

        <div className="flex flex-wrap gap-1">
          {ASSET_TAG_LABELS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTagFilter(t.id)}
              className={`rounded-[4px] border px-1.5 py-0.5 text-[12px] transition-colors cursor-pointer ${
                tagFilter === t.id
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--accent-text)]'
                  : 'border-[var(--border-default)] bg-[var(--surface-raised)] text-[var(--text-secondary)] hover:bg-[var(--surface-sunken)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {paletteNotice && (
          <div className="rounded-[4px] border border-[var(--success)]/30 bg-[var(--success-soft)] px-2 py-1 text-[12px] text-[var(--success)]">
            已从锁定母版提取主辅配色并同步至项目主题与标准色卡。
          </div>
        )}
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-2 p-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-raised)] p-4 text-center text-[12px] text-[var(--text-muted)]">
              当前分类暂无素材，请点击上方上传并可直接拖拽至画布或模块槽位。
            </div>
          ) : (
            filtered.map((asset) => {
              const isMaster =
                currentProject?.masterAssetId === asset.id ||
                asset.isMasterLocked;
              return (
                <DraggableAssetCard
                  key={asset.id}
                  asset={asset}
                  isMaster={isMaster}
                  onInsert={handleInsertAsset}
                  onToggleMaster={(id) =>
                    void setMasterAsset(isMaster ? undefined : id)
                  }
                  onExtractPalette={async (id) => {
                    await extractPaletteFromMaster(id);
                    setPaletteNotice(true);
                    setTimeout(() => setPaletteNotice(false), 2600);
                  }}
                  onUpdateTag={(id, cat) => void updateAssetTag(id, cat)}
                  onDelete={(id) => void removeAsset(id)}
                />
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
