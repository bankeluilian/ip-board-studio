import { describe, expect, it, vi } from 'vitest';
import { buildGenerationMaterialsZip } from '@/engine/export';
import {
  buildRepairPrompt,
  checkFinishedBoard,
  createGenerationDraft,
  type GenerationImage,
  type GenerationProjectOptions,
} from '@/engine/generation';
import { buildBoardPrompt } from '@/engine/promptBuilder';
import { BUILTIN_TEMPLATES } from '@/modules/presets/templates';
import { BoardSchema } from '@/schemas/board';
import { duplicateStoredProject, listProjectAssets, saveImportedProjectBundle } from '@/services/storage';
import { useProjectStore } from '@/store/projectStore';

const layout: GenerationImage = {
  name: '我的版式.png',
  dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
  width: 1600,
  height: 900,
  mimeType: 'image/png',
};
const role: GenerationImage = { ...layout, name: '灯船母版.png' };
const defaultInput: GenerationProjectOptions = {
  template: BUILTIN_TEMPLATES[0],
  projectName: '比赛提交版',
  theme: '',
  characterName: '',
  copy: '',
};
const copyText = '主标题：灯船过海\n设计说明：用灯火记录渔港的记忆。';

describe('Finished-board production', () => {
  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])('honors optional images (%s) and copy (%s) independently', (hasRole, hasCopy) => {
    const { project, assets } = createGenerationDraft({
      ...defaultInput,
      characterReference: hasRole ? role : undefined,
      copy: hasCopy ? copyText : '',
    });
    const prompt = buildBoardPrompt(project, project.boards[0], { assets }).fullPrompt;
    expect(prompt).not.toContain('比赛提交版');
    expect(prompt.includes(role.name)).toBe(hasRole);
    expect(prompt.includes(copyText)).toBe(hasCopy);
    expect(prompt.includes('自行创作一个原创 IP 角色')).toBe(!hasRole && !hasCopy);
    expect(prompt).toContain('补齐缺失的图像和文案');
  });

  it('packages the exact external layout, the actual role image and the same finished prompt', async () => {
    const { project, assets } = createGenerationDraft({
      ...defaultInput,
      layoutReference: layout,
      characterReference: role,
      copy: copyText,
    });
    const board = project.boards[0];
    const renderFallback = vi.fn();
    const zip = await buildGenerationMaterialsZip(project, board, assets, renderFallback);
    const compiled = buildBoardPrompt(project, board, { assets });

    expect(board.widthMm / board.heightMm).toBeCloseTo(layout.width / layout.height, 2);
    expect(BoardSchema.safeParse(board).success).toBe(true);
    expect(renderFallback).not.toHaveBeenCalled();
    expect(await zip.file(`版式参考图/${layout.name}`)?.async('base64')).toBe(layout.dataUrl.split(',')[1]);
    expect(await zip.file(`角色参考图/${role.name}`)?.async('base64')).toBe(role.dataUrl.split(',')[1]);
    expect(await zip.file('成品展板提示词.txt')?.async('string')).toBe(compiled.fullPrompt);
    expect(compiled.fullPrompt).toContain(`以随附的「${layout.name}」作为版式依据`);
    expect(compiled.fullPrompt).not.toContain('距画布左边');
    expect(compiled.layoutBlueprintJson).toContain('USE_PROVIDED_OR_CREATE');
    expect(compiled.layoutBlueprintJson).not.toContain('EXTERNAL_REFERENCE_REQUIRED');
  });

  it('keeps references and completed versions attached to the right boards after copying or importing a project', async () => {
    const store = useProjectStore.getState();
    await store.initialize();
    const project = await store.createGenerationProject({ ...defaultInput, layoutReference: layout, characterReference: role });
    const board = project!.boards[0];
    await store.addAsset({ ...layout, name: '第一版.png', finishedBoardId: board.id });
    await store.addAsset({ ...layout, name: '第二版.png', finishedBoardId: board.id });
    const assets = await listProjectAssets(project!.id);
    expect(assets).toHaveLength(4);

    const duplicate = await duplicateStoredProject(project!);
    const imported = await saveImportedProjectBundle({
      format: 'ip-board-project-v2',
      exportedAt: '2026-12-10T00:00:00.000Z',
      project,
      assets,
    });
    for (const destination of [duplicate, imported.project]) {
      const nextBoard = destination.boards[0];
      const nextAssets = await listProjectAssets(destination.id);
      expect(nextBoard.id).not.toBe(board.id);
      expect(nextBoard.layoutReferenceAssetId).not.toBe(board.layoutReferenceAssetId);
      expect(nextAssets.find((asset) => asset.id === nextBoard.layoutReferenceAssetId)?.name).toBe(layout.name);
      expect(nextAssets.find((asset) => asset.id === destination.masterAssetId)?.name).toBe(role.name);
      const versions = nextAssets.filter((asset) => asset.finishedBoardId === nextBoard.id).map((asset) => asset.name);
      expect(versions.sort()).toEqual(['第一版.png', '第二版.png']);
    }
  });

  it('checks print resolution from the original pixel dimensions and limits repair to the selected section', () => {
    const { project } = createGenerationDraft(defaultInput);
    const [board] = project.boards;
    expect(checkFinishedBoard(board, { ...layout, width: 3508, height: 4961 })).toMatchObject({
      ratioMatches: true,
      meetsResolution: true,
      targetWidth: 3508,
      targetHeight: 4961,
    });
    expect(checkFinishedBoard(board, layout)).toMatchObject({ ratioMatches: false, meetsResolution: false });
    const repair = buildRepairPrompt(board, '主标题', '原样写「灯船过海」');
    expect(repair).toContain('修改位置为「主标题」');
    expect(repair).toContain('原样写「灯船过海」');
    expect(repair).toContain('保持其他区块');
  });
});
