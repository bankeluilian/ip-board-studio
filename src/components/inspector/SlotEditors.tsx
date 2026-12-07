import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Crop,
  ImagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { CommitInput } from '@/components/ui/CommitInput';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import type {
  FontWeight,
  ImageFit,
  ImageSlot,
  MaskShape,
  ModuleInstance,
  ModuleSlot,
  SwatchSlot,
  TextAlign,
} from '@/schemas/module';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';
import { resolveImageSlotUrl } from '@/utils/assetResolver';
import { createId } from '@/utils/id';
import { readImageFileAsDataUrl } from '@/utils/image';

interface SlotEditorsProps {
  module: ModuleInstance;
  onOpenImageCrop: (moduleId: string, slot: ImageSlot) => void;
}

export function SlotEditors({ module, onOpenImageCrop }: SlotEditorsProps) {
  const activeSlotId = useEditorStore((s) => s.activeSlotId);
  const setActiveSlotId = useEditorStore((s) => s.setActiveSlotId);

  const assets = useProjectStore((s) => s.assets);
  const addAsset = useProjectStore((s) => s.addAsset);
  const updateModule = useProjectStore((s) => s.updateModule);
  const updateModuleSlot = useProjectStore((s) => s.updateModuleSlot);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetSlotRef = useRef<string | null>(null);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const slotId = uploadTargetSlotRef.current;
    e.target.value = '';
    if (!file || !slotId) return;

    const parsed = await readImageFileAsDataUrl(file);
    const asset = await addAsset({
      name: file.name,
      category: 'general',
      mimeType: parsed.mimeType,
      width: parsed.width,
      height: parsed.height,
      dataUrl: parsed.dataUrl,
    });
    if (asset) {
      updateModuleSlot(module.id, slotId, { assetId: asset.id });
    }
  };

  const addSlot = (type: 'image' | 'text' | 'swatch') => {
    const id = createId('slot');
    let nextSlot: ModuleSlot;
    if (type === 'image') {
      nextSlot = {
        id,
        type: 'image',
        label: `图片区域 ${module.slots.length + 1}`,
        fit: 'cover',
        maskShape: 'none',
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        cropX: 0,
        cropY: 0,
        cropWidth: 1,
        cropHeight: 1,
        opacity: 1,
        placeholderHint: '上传展示图片',
      };
    } else if (type === 'swatch') {
      nextSlot = {
        id,
        type: 'swatch',
        label: '色卡',
        hex: '#D46B2C',
        name: `色卡 ${module.slots.length + 1}`,
        ratioPct: 20,
      };
    } else {
      nextSlot = {
        id,
        type: 'text',
        label: `说明文本 ${module.slots.length + 1}`,
        text: '补充文字说明内容',
        fontFamily: 'PingFang SC',
        fontSizePt: 9,
        fontWeight: '400',
        color: '#2B2D31',
        lineHeight: 1.45,
        letterSpacing: 0,
        align: 'left',
      };
    }
    updateModule(module.id, { slots: [...module.slots, nextSlot] });
    setActiveSlotId(id);
  };

  const removeSlot = (slotId: string) => {
    if (module.slots.length <= 1) return;
    updateModule(module.id, {
      slots: module.slots.filter((s) => s.id !== slotId),
    });
    if (activeSlotId === slotId) setActiveSlotId(null);
  };

  return (
    <div className="space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFilePicked}
      />

      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[#252923]">
          内部结构槽位 ({module.slots.length})
        </span>
        <div className="flex gap-1">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => addSlot('image')}
            title="新增图片槽"
          >
            <Plus className="h-2.5 w-2.5" /> 图
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => addSlot('text')}
            title="新增文字槽"
          >
            <Plus className="h-2.5 w-2.5" /> 文
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => addSlot('swatch')}
            title="新增色卡"
          >
            <Plus className="h-2.5 w-2.5" /> 色
          </Button>
        </div>
      </div>

      {module.slots.map((slot) => {
        const isHighlighted = activeSlotId === slot.id;
        const resolvedUrl =
          slot.type === 'image' ? resolveImageSlotUrl(slot, assets) : undefined;

        return (
          <div
            key={slot.id}
            onClick={() => setActiveSlotId(slot.id)}
            className={`space-y-2 rounded-[6px] border p-2.5 transition-colors ${
              isHighlighted
                ? 'border-[#c85f34] bg-[#fbfaf7]'
                : 'border-[#e8e6de] bg-[#fffefa]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <CommitInput
                value={slot.label}
                onCommit={(label) =>
                  updateModuleSlot(module.id, slot.id, { label })
                }
                className="h-6 text-[11px] font-medium"
              />
              {module.slots.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeSlot(slot.id);
                  }}
                  title="删除该子区域"
                >
                  <Trash2 className="h-3 w-3 text-[#a83427]" />
                </Button>
              )}
            </div>

            {slot.type === 'text' && (
              <div className="space-y-2">
                <Textarea
                  value={slot.text}
                  rows={3}
                  onChange={(e) =>
                    updateModuleSlot(
                      module.id,
                      slot.id,
                      { text: e.target.value },
                      { debounceHistoryMs: 400 },
                    )
                  }
                />

                <div className="grid grid-cols-2 gap-1.5">
                  <Select
                    value={slot.fontFamily}
                    onValueChange={(v) =>
                      updateModuleSlot(module.id, slot.id, { fontFamily: v })
                    }
                  >
                    <SelectTrigger className="h-6 text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PingFang SC">苹方 / 思源黑</SelectItem>
                      <SelectItem value="Inter">Inter</SelectItem>
                      <SelectItem value="Microsoft YaHei">微软雅黑</SelectItem>
                      <SelectItem value="Georgia">衬线字体</SelectItem>
                      <SelectItem value="monospace">等宽字体</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select
                    value={slot.fontWeight}
                    onValueChange={(v) =>
                      updateModuleSlot(module.id, slot.id, {
                        fontWeight: v as FontWeight,
                      })
                    }
                  >
                    <SelectTrigger className="h-6 text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="400">常规 400</SelectItem>
                      <SelectItem value="500">中等 500</SelectItem>
                      <SelectItem value="600">半粗 600</SelectItem>
                      <SelectItem value="700">加粗 700</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <span className="text-[10px] text-[#77796e]">字号(pt)</span>
                    <Input
                      type="number"
                      min={6}
                      max={72}
                      step={0.5}
                      value={slot.fontSizePt}
                      onChange={(e) =>
                        updateModuleSlot(
                          module.id,
                          slot.id,
                          {
                            fontSizePt: Math.max(6, Number(e.target.value) || 9),
                          },
                          { debounceHistoryMs: 400 },
                        )
                      }
                      className="h-6 text-[11px]"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#77796e]">行距</span>
                    <Input
                      type="number"
                      min={1}
                      max={2.5}
                      step={0.05}
                      value={slot.lineHeight}
                      onChange={(e) =>
                        updateModuleSlot(
                          module.id,
                          slot.id,
                          {
                            lineHeight: Math.max(1, Number(e.target.value) || 1.4),
                          },
                          { debounceHistoryMs: 400 },
                        )
                      }
                      className="h-6 text-[11px]"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#77796e]">字距</span>
                    <Input
                      type="number"
                      min={-2}
                      max={10}
                      step={0.5}
                      value={slot.letterSpacing}
                      onChange={(e) =>
                        updateModuleSlot(
                          module.id,
                          slot.id,
                          {
                            letterSpacing: Number(e.target.value) || 0,
                          },
                          { debounceHistoryMs: 400 },
                        )
                      }
                      className="h-6 text-[11px]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <input
                      type="color"
                      value={slot.color}
                      onChange={(e) =>
                        updateModuleSlot(
                          module.id,
                          slot.id,
                          { color: e.target.value },
                          { debounceHistoryMs: 400 },
                        )
                      }
                      className="h-6 w-6 cursor-pointer rounded border border-[#e1dfd5] bg-white p-0.5"
                    />
                    <span className="font-mono text-[10px] text-[#6d7169]">
                      {slot.color}
                    </span>
                  </div>

                  <div className="flex rounded-[4px] border border-[#e1dfd5] bg-[#f7f7f3] p-0.5">
                    {(
                      [
                        { id: 'left', icon: AlignLeft },
                        { id: 'center', icon: AlignCenter },
                        { id: 'right', icon: AlignRight },
                      ] as const
                    ).map(({ id, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          updateModuleSlot(module.id, slot.id, {
                            align: id as TextAlign,
                          })
                        }
                        className={`rounded-[3px] p-1 cursor-pointer ${
                          slot.align === id
                            ? 'bg-white text-[#c85f34] shadow-xs'
                            : 'text-[#6d7169]'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {slot.type === 'image' && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="flex-1"
                    onClick={() => {
                      uploadTargetSlotRef.current = slot.id;
                      fileInputRef.current?.click();
                    }}
                  >
                    <ImagePlus className="h-3 w-3" />
                    {resolvedUrl ? '替换图片' : '上传图片'}
                  </Button>
                  {resolvedUrl && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      onClick={() => onOpenImageCrop(module.id, slot)}
                    >
                      <Crop className="h-3 w-3" />
                      精准裁剪
                    </Button>
                  )}
                </div>

                {assets.length > 0 && (
                  <Select
                    value={slot.assetId ?? ''}
                    onValueChange={(assetId) => {
                      updateModuleSlot(module.id, slot.id, { assetId });
                    }}
                  >
                    <SelectTrigger className="h-6 text-[10px]">
                      <SelectValue placeholder="从 IP 素材库选择图片..." />
                    </SelectTrigger>
                    <SelectContent>
                      {assets.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.isMasterLocked ? '★ ' : ''}
                          {a.name} ({a.width}×{a.height})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <span className="text-[10px] text-[#77796e]">适配方式</span>
                    <Select
                      value={slot.fit}
                      onValueChange={(v) =>
                        updateModuleSlot(module.id, slot.id, {
                          fit: v as ImageFit,
                        })
                      }
                    >
                      <SelectTrigger className="h-6 text-[11px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cover">铺满裁剪 Cover</SelectItem>
                        <SelectItem value="contain">完整留白 Contain</SelectItem>
                        <SelectItem value="fill">拉伸填充 Fill</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#77796e]">轮廓遮罩</span>
                    <Select
                      value={slot.maskShape ?? 'none'}
                      onValueChange={(v) =>
                        updateModuleSlot(module.id, slot.id, {
                          maskShape: v as MaskShape,
                        })
                      }
                    >
                      <SelectTrigger className="h-6 text-[11px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">直角方框</SelectItem>
                        <SelectItem value="rounded">柔滑圆角</SelectItem>
                        <SelectItem value="circle">正圆裁切</SelectItem>
                        <SelectItem value="badge-pin">金属徽章</SelectItem>
                        <SelectItem value="keychain-tag">挂件钥匙扣</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-[#77796e]">角标文字</span>
                  <CommitInput
                    value={slot.caption ?? ''}
                    onCommit={(caption) =>
                      updateModuleSlot(module.id, slot.id, { caption })
                    }
                    placeholder="角标文字"
                    className="h-6 text-[11px]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-[#77796e]">
                    <span>图片缩放</span>
                    <span className="studio-tabular">
                      {Math.round(slot.scale * 100)}%
                    </span>
                  </div>
                  <Slider
                    min={0.5}
                    max={2.5}
                    step={0.05}
                    value={[slot.scale]}
                    onValueChange={([v]) =>
                      updateModuleSlot(
                        module.id,
                        slot.id,
                        { scale: v },
                        { debounceHistoryMs: 400 },
                      )
                    }
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-[#77796e]">
                    <span>图片透明度</span>
                    <span className="studio-tabular">
                      {Math.round(slot.opacity * 100)}%
                    </span>
                  </div>
                  <Slider
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={[slot.opacity]}
                    onValueChange={([v]) =>
                      updateModuleSlot(
                        module.id,
                        slot.id,
                        { opacity: v },
                        { debounceHistoryMs: 400 },
                      )
                    }
                  />
                </div>
              </div>
            )}

            {slot.type === 'swatch' && (
              <SwatchEditor
                slot={slot}
                onChange={(patch, debounced) =>
                  updateModuleSlot(
                    module.id,
                    slot.id,
                    patch,
                    debounced ? { debounceHistoryMs: 400 } : undefined,
                  )
                }
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function SwatchEditor({
  slot,
  onChange,
}: {
  slot: SwatchSlot;
  onChange: (patch: Partial<SwatchSlot>, debounced?: boolean) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <input
          type="color"
          value={slot.hex}
          onChange={(e) =>
            onChange({ hex: e.target.value.toUpperCase() }, true)
          }
          className="h-7 w-8 shrink-0 cursor-pointer rounded border border-[#e1dfd5] bg-white p-0.5"
        />
        <CommitInput
          value={slot.hex}
          onCommit={(hex) => onChange({ hex: hex.toUpperCase() })}
          className="h-7 w-20 font-mono text-[11px]"
        />
        <CommitInput
          value={slot.name}
          onCommit={(name) => onChange({ name })}
          placeholder="色彩名称"
          className="h-7 flex-1 text-[11px]"
        />
      </div>
      <div className="grid grid-cols-[1fr_1fr_64px] gap-1.5">
        <CommitInput
          value={slot.cmyk ?? ''}
          onCommit={(cmyk) => onChange({ cmyk })}
          placeholder="CMYK 参数"
          className="h-6 text-[10px]"
        />
        <CommitInput
          value={slot.usage ?? ''}
          onCommit={(usage) => onChange({ usage })}
          placeholder="用途说明"
          className="h-6 text-[10px]"
        />
        <Input
          type="number"
          min={1}
          max={100}
          value={slot.ratioPct ?? 30}
          onChange={(e) =>
            onChange(
              { ratioPct: Math.max(1, Math.min(100, Number(e.target.value) || 10)) },
              true,
            )
          }
          title="配色占比 (%)"
          className="h-6 text-[10px] studio-tabular"
        />
      </div>
    </div>
  );
}
