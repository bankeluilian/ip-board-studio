import Dexie, { type Table } from 'dexie';
import { createSampleSeriesProject } from '@/modules/presets/samples';
import {
  AssetSchema,
  ProjectExportBundleSchema,
  ProjectSchema,
  TemplateSchema,
  type Asset,
  type Project,
  type Template,
} from '@/schemas/project';
import { registerAssetsInCache } from '@/utils/assetResolver';
import { createId } from '@/utils/id';

const storageSchema = {
  projects: 'id, updatedAt, name',
  assets: 'id, projectId, createdAt',
  templates: 'id, category, createdAt',
};

class IpBoardStudioDB extends Dexie {
  projects!: Table<Project, string>;
  assets!: Table<Asset, string>;
  templates!: Table<Template, string>;

  constructor() {
    super('ip-board-studio-db');
    this.version(1).stores(storageSchema);
    this.version(2).stores(storageSchema).upgrade(async (transaction) => {
      const projects = transaction.table<Project, string>('projects');
      const assets = transaction.table<Asset, string>('assets');
      for (const row of await projects.toArray()) {
        const parsed = ProjectSchema.safeParse(row);
        if (!parsed.success || !hasInlineSlotImages(parsed.data)) continue;
        const projectAssets = await assets.where('projectId').equals(row.id).toArray();
        const normalized = normalizeAndExtractAssets(parsed.data, projectAssets);
        await assets.bulkPut(normalized.extractedAssets);
        await projects.put(normalized.project);
      }
    });
  }
}

export const db = new IpBoardStudioDB();

/**
 * Strip inline Base64 dataUrls from ImageSlots and normalize them into separate Asset records
 * so Project state and Undo snapshots stay ultra-lightweight.
 */
function normalizeAndExtractAssets(
  project: Project,
  existingAssets: Asset[],
): { project: Project; extractedAssets: Asset[] } {
  const extractedAssets: Asset[] = [];
  const urlToAssetId = new Map<string, string>(
    existingAssets.map((a) => [a.dataUrl, a.id]),
  );
  const assetIds = new Set(existingAssets.map((asset) => asset.id));
  let masterAssetId = project.masterAssetId;

  const boards = project.boards.map((board) => ({
    ...board,
    modules: board.modules.map((mod) => ({
      ...mod,
      slots: mod.slots.map((slot) => {
        if (slot.type !== 'image' || !slot.imageUrl) return slot;
        if (slot.assetId && assetIds.has(slot.assetId)) {
          return { ...slot, imageUrl: undefined };
        }
        const replacesMaster = Boolean(slot.assetId && slot.assetId === masterAssetId);
        let nextAssetId = urlToAssetId.get(slot.imageUrl);
        if (!nextAssetId) {
          nextAssetId = createId('asset');
          extractedAssets.push({
            id: nextAssetId,
            projectId: project.id,
            name: `${mod.name}_${slot.label}.png`,
            category: replacesMaster ? 'master' : 'general',
            isMasterLocked: replacesMaster,
            mimeType: slot.imageUrl.match(/^data:([^;,]+)/)?.[1] ?? 'image/png',
            width: 400,
            height: 400,
            dataUrl: slot.imageUrl,
            createdAt: Date.now(),
          });
          urlToAssetId.set(slot.imageUrl, nextAssetId);
        }
        if (replacesMaster) masterAssetId = nextAssetId;
        return {
          ...slot,
          assetId: nextAssetId,
          imageUrl: undefined,
        };
      }),
    })),
  }));

  return {
    project: { ...project, masterAssetId, boards },
    extractedAssets,
  };
}

function hasInlineSlotImages(project: Project): boolean {
  return project.boards.some((board) =>
    board.modules.some((mod) =>
      mod.slots.some((slot) => slot.type === 'image' && Boolean(slot.imageUrl)),
    ),
  );
}

export async function listStoredProjects(): Promise<Project[]> {
  const rows = await db.projects.orderBy('updatedAt').reverse().toArray();
  const valid: Project[] = [];
  for (const row of rows) {
    const parsed = ProjectSchema.safeParse(row);
    if (parsed.success) {
      valid.push(parsed.data);
    }
  }
  return valid;
}

async function persistProject(project: Project, attachments: Asset[] = []): Promise<{
  project: Project;
  extractedAssets: Asset[];
}> {
  const parsed = ProjectSchema.parse(project);
  if (attachments.length === 0 && !hasInlineSlotImages(parsed)) {
    await db.projects.put(parsed);
    return { project: parsed, extractedAssets: [] };
  }

  const parsedAttachments = attachments.map((asset) => AssetSchema.parse(asset));
  const normalized = await db.transaction('rw', db.projects, db.assets, async () => {
    await db.assets.bulkPut(parsedAttachments);
    const assets = await db.assets.where('projectId').equals(parsed.id).toArray();
    const result = normalizeAndExtractAssets(parsed, assets);
    await db.assets.bulkPut(result.extractedAssets);
    await db.projects.put(result.project);
    return result;
  });
  registerAssetsInCache([...parsedAttachments, ...normalized.extractedAssets]);
  return normalized;
}

export async function saveStoredProject(project: Project, attachments?: Asset[]): Promise<Project> {
  const saved = await persistProject({ ...project, updatedAt: Date.now() }, attachments);
  return saved.project;
}

export async function deleteStoredProject(projectId: string): Promise<void> {
  await db.transaction('rw', db.projects, db.assets, async () => {
    await db.projects.delete(projectId);
    await db.assets.where('projectId').equals(projectId).delete();
  });
}

export async function duplicateStoredProject(project: Project): Promise<Project> {
  const now = Date.now();
  const newProjectId = createId('proj');
  const boardIdMap = new Map(project.boards.map((board) => [board.id, createId('board')]));
  const sourceAssets = (await listProjectAssets(project.id)).filter(
    (asset) => !asset.finishedBoardId || boardIdMap.has(asset.finishedBoardId),
  );
  const assetIdMap = new Map<string, string>();
  const clonedAssets: Asset[] = sourceAssets.map((a) => {
    const nextAssetId = createId('asset');
    assetIdMap.set(a.id, nextAssetId);
    return {
      ...a,
      id: nextAssetId,
      projectId: newProjectId,
      createdAt: a.finishedBoardId ? a.createdAt : now,
      finishedBoardId: a.finishedBoardId ? boardIdMap.get(a.finishedBoardId) : undefined,
    };
  });

  const clonedBoards = project.boards.map((b) => {
    return {
      ...b,
      id: boardIdMap.get(b.id)!,
      projectId: newProjectId,
      layoutReferenceAssetId: b.layoutReferenceAssetId ? assetIdMap.get(b.layoutReferenceAssetId) : undefined,
      modules: b.modules.map((m) => ({
        ...m,
        id: createId('mod'),
        slots: m.slots.map((s) =>
          s.type === 'image'
            ? {
                ...s,
                id: createId('slot'),
                assetId: s.assetId ? (assetIdMap.get(s.assetId) ?? s.assetId) : undefined,
                imageUrl: undefined,
              }
            : { ...s, id: createId('slot') },
        ),
      })),
    };
  });

  const cloned: Project = {
    ...project,
    id: newProjectId,
    name: `${project.name}（副本）`,
    masterAssetId: project.masterAssetId
      ? (assetIdMap.get(project.masterAssetId) ?? project.masterAssetId)
      : undefined,
    createdAt: now,
    updatedAt: now,
    boards: clonedBoards,
    activeBoardId: boardIdMap.get(project.activeBoardId) ?? clonedBoards[0].id,
  };

  await db.transaction('rw', db.projects, db.assets, async () => {
    if (clonedAssets.length > 0) {
      await db.assets.bulkPut(clonedAssets);
      registerAssetsInCache(clonedAssets);
    }
    await db.projects.put(ProjectSchema.parse(cloned));
  });

  return cloned;
}

export async function saveStoredAsset(asset: Asset): Promise<Asset> {
  const parsed = AssetSchema.parse(asset);
  await db.assets.put(parsed);
  registerAssetsInCache([parsed]);
  return parsed;
}

export async function saveStoredAssetsBulk(assets: Asset[]): Promise<Asset[]> {
  if (assets.length === 0) return [];
  const parsed = assets.map((a) => AssetSchema.parse(a));
  await db.assets.bulkPut(parsed);
  registerAssetsInCache(parsed);
  return parsed;
}

export async function updateStoredAsset(
  assetId: string,
  patch: Partial<Pick<Asset, 'name' | 'category' | 'isMasterLocked'>>,
): Promise<Asset | null> {
  const existing = await db.assets.get(assetId);
  if (!existing) return null;
  const updated = AssetSchema.parse({ ...existing, ...patch });
  await db.assets.put(updated);
  registerAssetsInCache([updated]);
  return updated;
}

export async function deleteStoredAsset(assetId: string): Promise<void> {
  await db.assets.delete(assetId);
}

export async function listProjectAssets(projectId: string): Promise<Asset[]> {
  const list = await db.assets.where('projectId').equals(projectId).reverse().toArray();
  registerAssetsInCache(list);
  return list;
}

export async function saveImportedProjectBundle(
  raw: unknown,
): Promise<{ project: Project; assets: Asset[] }> {
  const now = Date.now();
  const newProjId = createId('proj');

  const bundleParsed = ProjectExportBundleSchema.safeParse(raw);
  if (bundleParsed.success) {
    const srcProj = bundleParsed.data.project;
    const boardIdMap = new Map(srcProj.boards.map((board) => [board.id, createId('board')]));
    const assetIdMap = new Map<string, string>();
    const sourceAssets = bundleParsed.data.assets.filter(
      (asset) => !asset.finishedBoardId || boardIdMap.has(asset.finishedBoardId),
    );
    const assets: Asset[] = sourceAssets.map((a) => {
      const nextId = createId('asset');
      assetIdMap.set(a.id, nextId);
      return {
        ...a,
        id: nextId,
        projectId: newProjId,
        createdAt: a.finishedBoardId ? a.createdAt : now,
        finishedBoardId: a.finishedBoardId ? boardIdMap.get(a.finishedBoardId) : undefined,
      };
    });

    const boards = srcProj.boards.map((b) => {
      return {
        ...b,
        id: boardIdMap.get(b.id)!,
        projectId: newProjId,
        layoutReferenceAssetId: b.layoutReferenceAssetId ? assetIdMap.get(b.layoutReferenceAssetId) : undefined,
        modules: b.modules.map((m) => ({
          ...m,
          slots: m.slots.map((s) =>
            s.type === 'image'
              ? {
                  ...s,
                  assetId: s.assetId ? (assetIdMap.get(s.assetId) ?? s.assetId) : undefined,
                }
              : s,
          ),
        })),
      };
    });

    const importedProject: Project = ProjectSchema.parse({
      ...srcProj,
      id: newProjId,
      name: `${srcProj.name}（导入）`,
      masterAssetId: srcProj.masterAssetId
        ? (assetIdMap.get(srcProj.masterAssetId) ?? srcProj.masterAssetId)
        : undefined,
      createdAt: now,
      updatedAt: now,
      boards,
      activeBoardId: boardIdMap.get(srcProj.activeBoardId) ?? boards[0].id,
    });

    const normalized = normalizeAndExtractAssets(importedProject, assets);
    const allAssets = [...assets, ...normalized.extractedAssets];
    const project = {
      ...normalized.project,
      masterAssetId: allAssets.find((asset) => asset.id === normalized.project.masterAssetId)?.id,
    };
    await db.transaction('rw', db.projects, db.assets, async () => {
      await db.assets.bulkPut(allAssets);
      await db.projects.put(project);
    });
    registerAssetsInCache(allAssets);
    return { project, assets: allAssets };
  }

  // Fallback: v1 plain Project JSON
  const v1Parsed = ProjectSchema.safeParse(raw);
  if (!v1Parsed.success) {
    throw new Error(
      `项目 JSON 格式校验失败: ${v1Parsed.error.issues[0]?.message ?? '结构不合法'}`,
    );
  }
  const boardIdMap = new Map<string, string>();
  const boards = v1Parsed.data.boards.map((b) => {
    const nbId = createId('board');
    boardIdMap.set(b.id, nbId);
    return { ...b, id: nbId, projectId: newProjId };
  });

  const baseProj: Project = {
    ...v1Parsed.data,
    id: newProjId,
    name: `${v1Parsed.data.name}（导入）`,
    createdAt: now,
    updatedAt: now,
    boards,
    activeBoardId: boardIdMap.get(v1Parsed.data.activeBoardId) ?? boards[0].id,
  };
  const { project, extractedAssets } = await persistProject(baseProj);
  return { project, assets: extractedAssets };
}

export async function listCustomTemplates(): Promise<Template[]> {
  const rows = await db.templates.orderBy('createdAt').reverse().toArray();
  return rows.flatMap((row) => {
    const parsed = TemplateSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function saveCustomTemplate(template: Template): Promise<Template> {
  const parsed = TemplateSchema.parse(template);
  await db.templates.put(parsed);
  return parsed;
}

export async function deleteCustomTemplate(templateId: string): Promise<void> {
  await db.templates.delete(templateId);
}

export function ensureSeededDatabase(): Promise<Project[]> {
  return db.transaction('rw', db.projects, async () => {
    const existing = await listStoredProjects();
    if (existing.length > 0 || await db.projects.count() > 0) return existing;
    const sample = ProjectSchema.parse(createSampleSeriesProject());
    await db.projects.add(sample);
    return [sample];
  });
}
