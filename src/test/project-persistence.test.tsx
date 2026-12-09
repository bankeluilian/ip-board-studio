import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import Dexie from 'dexie';
import { describe, expect, it, vi } from 'vitest';
import { TopNav } from '@/components/layout/TopNav';
import { createEmptyProject } from '@/modules/presets/samples';
import { db, ensureSeededDatabase, listProjectAssets } from '@/services/storage';
import { useProjectStore } from '@/store/projectStore';

describe('Project persistence', () => {
  it('upgrades a v1 inline image and its master reference without editing the board', async () => {
    const legacy = createEmptyProject('保留旧工程');
    const board = legacy.boards[0];
    board.backgroundColor = '#385261';
    const image = board.modules.flatMap((mod) => mod.slots)
      .find((slot) => slot.type === 'image')!;
    const dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
    image.assetId = 'missing-legacy-asset';
    image.imageUrl = dataUrl;
    legacy.masterAssetId = image.assetId;

    const oldDb = new Dexie(db.name);
    oldDb.version(1).stores({
      projects: 'id, updatedAt, name',
      assets: 'id, projectId, createdAt',
      templates: 'id, category, createdAt',
    });
    try {
      await oldDb.table('projects').add(legacy);
    } finally {
      oldDb.close();
    }

    const [reopened] = await ensureSeededDatabase();
    expect(reopened.id).toBe(legacy.id);
    expect(reopened.updatedAt).toBe(legacy.updatedAt);
    expect(reopened.boards[0].id).toBe(board.id);
    expect(reopened.boards[0].backgroundColor).toBe('#385261');
    const [asset] = await listProjectAssets(legacy.id);
    expect(asset?.dataUrl).toBe(dataUrl);
    expect(reopened.masterAssetId).toBe(asset.id);
    const bound = reopened.boards[0].modules.flatMap((mod) => mod.slots)
      .find((slot) => slot.id === image.id);
    expect(bound).toMatchObject({ assetId: asset.id, imageUrl: undefined });
    expect(await listProjectAssets(legacy.id)).toHaveLength(1);
  });

  it('flushes the outgoing board and image binding when opening a second project immediately', async () => {
    const store = useProjectStore.getState();
    await store.initialize();
    const first = await store.createNewProject('要保存的项目');
    const second = await store.createNewProject('切换目标');
    if (!first || !second) throw new Error('Project creation failed');
    await store.openProject(first.id);

    const asset = await store.addAsset({
      name: '主图.png',
      mimeType: 'image/png',
      width: 64,
      height: 64,
      dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    });
    if (!asset) throw new Error('Test asset upload failed');
    const imageModule = first.boards[0].modules.find((mod) =>
      mod.slots.some((slot) => slot.type === 'image'),
    )!;
    const image = imageModule.slots.find((slot) => slot.type === 'image')!;
    store.updateModuleSlot(imageModule.id, image.id, { assetId: asset.id });
    await store.setMasterAsset(asset.id);
    store.updateBoardSettings({ backgroundColor: '#37434f' });

    await store.openProject(second.id);
    expect(useProjectStore.getState().currentProject?.id).toBe(second.id);
    const saved = await db.projects.get(first.id);
    expect(saved?.boards[0].backgroundColor).toBe('#37434f');
    expect(saved?.masterAssetId).toBe(asset.id);
    expect(saved?.boards[0].modules.find((mod) => mod.id === imageModule.id)?.slots)
      .toContainEqual(expect.objectContaining({ id: image.id, assetId: asset.id }));
  });

  it('writes the latest edit when an older save is already in progress', async () => {
    const store = useProjectStore.getState();
    const first = await store.createNewProject('连续编辑的项目');
    const second = await store.createNewProject('保存后的切换目标');
    if (!first || !second) throw new Error('Project creation failed');
    await store.openProject(first.id);

    let resumeWrite!: () => void;
    const paused = new Promise<void>((resolve) => { resumeWrite = resolve; });
    const originalPut = db.projects.put.bind(db.projects);
    const put = vi.spyOn(db.projects, 'put').mockImplementationOnce((...args) =>
      paused.then(() => originalPut(...args)) as ReturnType<typeof originalPut>,
    );

    try {
      store.updateBoardSettings({ backgroundColor: '#123456' });
      const firstSave = store.saveNow();
      await vi.waitFor(() => expect(put).toHaveBeenCalledOnce());
      store.updateBoardSettings({ backgroundColor: '#654321' });
      const switchProject = store.openProject(second.id);
      resumeWrite();
      await Promise.all([firstSave, switchProject]);

      expect((await db.projects.get(first.id))?.boards[0].backgroundColor).toBe('#654321');
      expect(useProjectStore.getState().currentProject?.id).toBe(second.id);
      expect(useProjectStore.getState().hasUnsavedChanges).toBe(false);
    } finally {
      resumeWrite();
      put.mockRestore();
    }
  });

  it('keeps the outgoing draft open after a failed write and lets the user retry', async () => {
    const store = useProjectStore.getState();
    const first = await store.createNewProject('继续保留的草稿');
    const second = await store.createNewProject('暂不切换的目标');
    if (!first || !second) throw new Error('Project creation failed');
    await store.openProject(first.id);
    store.updateBoardSettings({ backgroundColor: '#527348' });

    const put = vi.spyOn(db.projects, 'put').mockRejectedValueOnce(
      new DOMException('Test write failure', 'QuotaExceededError'),
    );
    try {
      await store.openProject(second.id);
      expect(useProjectStore.getState().currentProject?.id).toBe(first.id);
      expect(useProjectStore.getState().saveStatus).toBe('error');

      render(<TopNav onOpenNewProject={() => {}} />);
      const retry = screen.getByRole('button', { name: /保存失败.*重试/ });
      expect(screen.queryByText('已保存')).not.toBeInTheDocument();
      fireEvent.click(retry);

      await waitFor(() => expect(useProjectStore.getState().saveStatus).toBe('saved'));
      expect((await db.projects.get(first.id))?.boards[0].backgroundColor).toBe('#527348');
    } finally {
      put.mockRestore();
    }
  });
});
