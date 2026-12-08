import type { ImageSlot } from '@/schemas/module';
import type { Asset } from '@/schemas/project';

const memoryAssetRegistry = new Map<string, Asset>();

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
  }
  return slot.imageUrl;
}
