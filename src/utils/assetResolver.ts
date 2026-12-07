import { TEA_TEMPLATE_ASSET_ENTRIES } from '@/modules/presets/teaIllustrations';
import type { ImageSlot } from '@/schemas/module';
import type { Asset } from '@/schemas/project';

const memoryAssetRegistry = new Map<string, Asset>();
const teaFallbackMap = new Map<string, string>(
  TEA_TEMPLATE_ASSET_ENTRIES.map((e) => [e.id, e.dataUrl]),
);

export function registerAssetsInCache(assets: Asset[]) {
  for (const asset of assets) {
    memoryAssetRegistry.set(asset.id, asset);
  }
}

export function getAssetById(
  assetId: string | undefined,
  projectAssets?: Asset[],
): Asset | undefined {
  if (!assetId) return undefined;
  if (projectAssets) {
    const found = projectAssets.find((a) => a.id === assetId);
    if (found) {
      memoryAssetRegistry.set(found.id, found);
      return found;
    }
  }
  return memoryAssetRegistry.get(assetId);
}

export function resolveImageSlotUrl(
  slot: Pick<ImageSlot, 'assetId' | 'imageUrl'>,
  projectAssets?: Asset[],
): string | undefined {
  if (slot.assetId) {
    const asset = getAssetById(slot.assetId, projectAssets);
    if (asset?.dataUrl) return asset.dataUrl;
    const rawTeaKey = slot.assetId.includes('__asset_tea_')
      ? slot.assetId.slice(slot.assetId.indexOf('__') + 2)
      : slot.assetId;
    const teaFallback = teaFallbackMap.get(rawTeaKey);
    if (teaFallback) return teaFallback;
  }
  return slot.imageUrl;
}
