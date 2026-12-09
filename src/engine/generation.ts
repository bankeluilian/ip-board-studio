import { createProjectFromTemplate } from '@/modules/presets/samples';
import type { Board } from '@/schemas/board';
import type { Asset, Project, Template } from '@/schemas/project';
import { createId } from '@/utils/id';
import { readImageFileAsDataUrl } from '@/utils/image';
import { mmToExportPx, roundMm } from '@/utils/units';

export type GenerationImage = Pick<Asset, 'name' | 'dataUrl' | 'width' | 'height' | 'mimeType'>;

export const GENERATION_IMAGE_TYPES = 'image/png,image/jpeg,image/webp';

export async function readGenerationImage(file: File): Promise<GenerationImage> {
  if (!GENERATION_IMAGE_TYPES.split(',').includes(file.type)) {
    throw new Error('请选择 PNG、JPG 或 WebP 图片。');
  }
  return { ...await readImageFileAsDataUrl(file), name: file.name };
}

export interface GenerationProjectOptions {
  template: Template;
  projectName: string;
  theme: string;
  characterName: string;
  copy: string;
  layoutReference?: GenerationImage;
  characterReference?: GenerationImage;
}

export function createGenerationDraft(options: GenerationProjectOptions) {
  const project = createProjectFromTemplate(options.template, options.projectName.trim() || '新 IP 展板');
  const board = project.boards[0];
  project.themePrompt = options.theme.trim();
  project.ipProfile.characterName = options.characterName.trim() || '未命名角色';
  project.ipProfile.tagline = '';
  board.generationCopy = options.copy.trim() || undefined;

  const assets: Asset[] = [];
  if (options.layoutReference) {
    const image = options.layoutReference;
    const imageRatio = image.width / image.height;
    if (imageRatio < 1 / 40 || imageRatio > 40) {
      throw new Error('参考图过窄或过长，请使用完整的展板图片。');
    }
    const boardRatio = board.widthMm / board.heightMm;
    if (Math.abs(imageRatio / boardRatio - 1) > 0.02) {
      const shortestEdge = Math.min(image.width, image.height);
      const scale = Math.max(
        50 / shortestEdge,
        Math.min(board.widthMm / image.width, board.heightMm / image.height),
      );
      const widthMm = roundMm(image.width * scale);
      const heightMm = roundMm(image.height * scale);
      const scaleX = widthMm / board.widthMm;
      const scaleY = heightMm / board.heightMm;
      board.modules = board.modules.map((mod) => {
        const width = Math.max(10, roundMm(mod.widthMm * scaleX));
        const height = Math.max(10, roundMm(mod.heightMm * scaleY));
        return {
          ...mod,
          xMm: Math.max(0, Math.min(widthMm - width, roundMm(mod.xMm * scaleX))),
          yMm: Math.max(0, Math.min(heightMm - height, roundMm(mod.yMm * scaleY))),
          widthMm: width,
          heightMm: height,
        };
      });
      board.sizePreset = 'CUSTOM';
      board.widthMm = widthMm;
      board.heightMm = heightMm;
    }
    const id = createId('asset');
    board.layoutReferenceAssetId = id;
    assets.push({
      ...image,
      id,
      projectId: project.id,
      category: 'reference',
      isMasterLocked: false,
      createdAt: project.createdAt,
    });
  }

  if (options.characterReference) {
    const id = createId('asset');
    project.masterAssetId = id;
    assets.push({
      ...options.characterReference,
      id,
      projectId: project.id,
      category: 'master',
      isMasterLocked: true,
      createdAt: project.createdAt,
    });
  }

  return { project, assets };
}

export function getLayoutReference(board: Board, assets: readonly Asset[]) {
  return assets.find((asset) =>
    asset.id === board.layoutReferenceAssetId && asset.projectId === board.projectId,
  );
}

export function getCharacterReference(project: Project, assets: ReadonlyMap<string, Asset>) {
  const explicit = project.masterAssetId ? assets.get(project.masterAssetId) : undefined;
  if (explicit) return explicit;
  const categorized = [...assets.values()].find((asset) => asset.isMasterLocked || asset.category === 'master');
  if (categorized) return categorized;
  for (const board of project.boards) {
    for (const mod of board.modules) {
      if (!mod.visible || mod.category !== 'character') continue;
      for (const slot of mod.slots) {
        if (slot.type !== 'image' || !slot.assetId) continue;
        const asset = assets.get(slot.assetId);
        if (asset) return asset;
      }
    }
  }
  return undefined;
}

export function checkFinishedBoard(board: Board, image: GenerationImage) {
  const width = mmToExportPx(board.widthMm, board.dpi);
  const height = mmToExportPx(board.heightMm, board.dpi);
  const ratioDifference = Math.abs((image.width / image.height) / (board.widthMm / board.heightMm) - 1);
  return {
    ratioMatches: ratioDifference <= 0.02,
    ratioDifference: Math.round(ratioDifference * 1000) / 10,
    meetsResolution: image.width >= width && image.height >= height,
    targetWidth: width,
    targetHeight: height,
    effectiveDpi: Math.floor(Math.min(image.width * 25.4 / board.widthMm, image.height * 25.4 / board.heightMm)),
  };
}

export function buildRepairPrompt(board: Board, section: string, issue: string) {
  return [
    '请以随附的当前成品展板图为底图，进行局部返修，并输出一张修改后的完整 IP 设计展板图片。',
    `修改位置为「${section.trim()}」。请按下面的要求修改该处：\n${issue.trim()}`,
    '保持其他区块的位置、尺寸、角色形象、文案、配色和装饰。若一并提供版式参考图，使用它核对该区块的边界与对齐。',
    `保持原有画幅与留白。成品目标尺寸为 ${board.widthMm} × ${board.heightMm} 毫米，目标精度为 ${board.dpi} DPI。`,
  ].join('\n\n');
}
