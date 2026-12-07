import Dexie, { type Table } from 'dexie';
import { buildSampleAssetsForProject } from '@/modules/presets/illustrations';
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

class IpBoardStudioDB extends Dexie {
  projects!: Table<Project, string>;
  assets!: Table<Asset, string>;
  templates!: Table<Template, string>;

  constructor() {
    super('ip-board-studio-db');
    this.version(1).stores({
      projects: 'id, updatedAt, name',
      assets: 'id, projectId, createdAt',
      templates: 'id, category, createdAt',
    });
  }
}

export const db = new IpBoardStudioDB();

/**
 * Strip inline Base64 dataUrls from ImageSlots and normalize them into separate Asset records
 * so Project state and Undo snapshots stay ultra-lightweight.
 */
export async function normalizeAndExtractAssets(
  project: Project,
  existingAssets: Asset[] = [],
): Promise<{ project: Project; extractedAssets: Asset[] }> {
  const extractedAssets: Asset[] = [];
  const urlToAssetId = new Map<string, string>(
    existingAssets.map((a) => [a.dataUrl, a.id]),
  );

  const boards = project.boards.map((board) => ({
    ...board,
    modules: board.modules.map((mod) => ({
      ...mod,
      slots: mod.slots.map((slot) => {
        if (slot.type !== 'image') return slot;
        let nextAssetId = slot.assetId;
        if (!nextAssetId && slot.imageUrl) {
          const hit = urlToAssetId.get(slot.imageUrl);
          if (hit) {
            nextAssetId = hit;
          } else {
            const newId = createId('asset');
            const asset: Asset = {
              id: newId,
              projectId: project.id,
              name: `${mod.name}_${slot.label}.png`,
              category: 'general',
              isMasterLocked: false,
              mimeType: 'image/png',
              width: 400,
              height: 400,
              dataUrl: slot.imageUrl,
              createdAt: Date.now(),
            };
            extractedAssets.push(asset);
            urlToAssetId.set(slot.imageUrl, newId);
            nextAssetId = newId;
          }
        }
        return {
          ...slot,
          assetId: nextAssetId,
          imageUrl: undefined,
        };
      }),
    })),
  }));

  if (extractedAssets.length > 0) {
    await db.assets.bulkPut(extractedAssets);
    registerAssetsInCache(extractedAssets);
  }

  return {
    project: { ...project, boards },
    extractedAssets,
  };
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

export async function saveStoredProject(project: Project): Promise<Project> {
  const { project: cleanProject } = await normalizeAndExtractAssets(project);
  const normalized: Project = {
    ...cleanProject,
    updatedAt: Date.now(),
  };
  const parsed = ProjectSchema.parse(normalized);
  await db.projects.put(parsed);
  return parsed;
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
  const sourceAssets = await listProjectAssets(project.id);
  const assetIdMap = new Map<string, string>();
  const clonedAssets: Asset[] = sourceAssets.map((a) => {
    const nextAssetId = createId('asset');
    assetIdMap.set(a.id, nextAssetId);
    return {
      ...a,
      id: nextAssetId,
      projectId: newProjectId,
      createdAt: now,
    };
  });

  const boardIdMap = new Map<string, string>();
  const clonedBoards = project.boards.map((b) => {
    const nextBoardId = createId('board');
    boardIdMap.set(b.id, nextBoardId);
    return {
      ...b,
      id: nextBoardId,
      projectId: newProjectId,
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
    const assetIdMap = new Map<string, string>();
    const assets: Asset[] = bundleParsed.data.assets.map((a) => {
      const nextId = createId('asset');
      assetIdMap.set(a.id, nextId);
      return { ...a, id: nextId, projectId: newProjId, createdAt: now };
    });

    const boardIdMap = new Map<string, string>();
    const boards = srcProj.boards.map((b) => {
      const nextBoardId = createId('board');
      boardIdMap.set(b.id, nextBoardId);
      return {
        ...b,
        id: nextBoardId,
        projectId: newProjId,
        modules: b.modules.map((m) => ({
          ...m,
          slots: m.slots.map((s) =>
            s.type === 'image'
              ? {
                  ...s,
                  assetId: s.assetId ? (assetIdMap.get(s.assetId) ?? s.assetId) : undefined,
                  imageUrl: undefined,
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
        ? assetIdMap.get(srcProj.masterAssetId)
        : undefined,
      createdAt: now,
      updatedAt: now,
      boards,
      activeBoardId: boardIdMap.get(srcProj.activeBoardId) ?? boards[0].id,
    });

    await db.transaction('rw', db.projects, db.assets, async () => {
      if (assets.length > 0) {
        await db.assets.bulkPut(assets);
        registerAssetsInCache(assets);
      }
      await db.projects.put(importedProject);
    });

    return { project: importedProject, assets };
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
  const { project: normalized, extractedAssets } =
    await normalizeAndExtractAssets(baseProj);
  await db.projects.put(ProjectSchema.parse(normalized));
  return { project: normalized, assets: extractedAssets };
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

let seedPromise: Promise<Project[]> | null = null;

function hasInlineSlotImages(project: Project): boolean {
  return project.boards.some((b) =>
    b.modules.some((m) =>
      m.slots.some((s) => s.type === 'image' && Boolean(s.imageUrl)),
    ),
  );
}

function projectHasAnyBoundAsset(project: Project): boolean {
  return project.boards.some((b) =>
    b.modules.some((m) =>
      m.slots.some((s) => s.type === 'image' && Boolean(s.assetId)),
    ),
  );
}

const CANONICAL_SAMPLE_PROJECT_ID = 'proj_sample_series';

function isLegacySampleProject(project: Project): boolean {
  return (
    project.id === CANONICAL_SAMPLE_PROJECT_ID ||
    project.id === 'proj_sample_huiweng' ||
    project.name.includes('云小墨') ||
    project.name.includes('小晦翁') ||
    project.name.includes('朱子') ||
    project.themePrompt.includes('小晦翁') ||
    project.themePrompt.includes('朱子')
  );
}

/**
 * Restore or freshly seed the canonical built-in 5-board "云小墨" v2 sample project
 * along with its 22 SVG assets in IndexedDB.
 */
export async function restoreBuiltInSampleProject(): Promise<{
  project: Project;
  assets: Asset[];
}> {
  const sample = ProjectSchema.parse(createSampleSeriesProject());
  const sampleAssets = buildSampleAssetsForProject(sample.id);
  await db.transaction('rw', db.projects, db.assets, async () => {
    await db.assets.where('projectId').equals(sample.id).delete();
    await db.assets.bulkPut(sampleAssets);
    await db.projects.put(sample);
  });
  registerAssetsInCache(sampleAssets);
  return { project: sample, assets: sampleAssets };
}

export async function ensureSeededDatabase(): Promise<Project[]> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    const existing = await listStoredProjects();
    if (existing.length > 0) {
      let mutated = false;
      let upgradedSampleExists = existing.some(
        (p) => p.id === CANONICAL_SAMPLE_PROJECT_ID,
      );

      for (const proj of existing) {
        const assets = await listProjectAssets(proj.id);
        const isSample = isLegacySampleProject(proj);

        if (
          isSample &&
          proj.id !== CANONICAL_SAMPLE_PROJECT_ID &&
          ((assets.length === 0 && !proj.masterAssetId) ||
            proj.id === 'proj_sample_huiweng' ||
            (!proj.name.endsWith('（副本）') &&
              (proj.name.includes('小晦翁') || proj.name.includes('朱子'))))
        ) {
          // Upgrade legacy / former sample IDs in place to canonical v2 sample + 22 assets
          if (!upgradedSampleExists) {
            await restoreBuiltInSampleProject();
            upgradedSampleExists = true;
          }
          await db.assets.where('projectId').equals(proj.id).delete();
          await db.projects.delete(proj.id);
          mutated = true;
          continue;
        }

        if (isSample && proj.id === CANONICAL_SAMPLE_PROJECT_ID) {
          if (assets.length === 0) {
            if (!projectHasAnyBoundAsset(proj) || !proj.masterAssetId) {
              await restoreBuiltInSampleProject();
            } else {
              const seededAssets = buildSampleAssetsForProject(proj.id);
              await db.assets.bulkPut(seededAssets);
              registerAssetsInCache(seededAssets);
            }
            mutated = true;
            continue;
          }
          // Refresh built-in SVG sample assets if stored before explicit width/height attributes were added
          const needsSvgDimensionRefresh = assets.some(
            (a) =>
              a.id.startsWith('asset_sample_') &&
              a.mimeType === 'image/svg+xml' &&
              !decodeURIComponent(a.dataUrl).includes('width='),
          );
          if (needsSvgDimensionRefresh) {
            const freshById = new Map(
              buildSampleAssetsForProject(proj.id).map((a) => [a.id, a]),
            );
            const updatedSamples = assets.flatMap((a) => {
              const fresh = freshById.get(a.id);
              return fresh ? [{ ...a, dataUrl: fresh.dataUrl }] : [];
            });
            if (updatedSamples.length > 0) {
              await db.assets.bulkPut(updatedSamples);
              registerAssetsInCache(updatedSamples);
            }
          }
        }

        if (hasInlineSlotImages(proj)) {
          const { project: cleaned } = await normalizeAndExtractAssets(
            proj,
            assets,
          );
          await db.projects.put(ProjectSchema.parse(cleaned));
          mutated = true;
        }
      }
      return mutated ? listStoredProjects() : existing;
    }

    const { project } = await restoreBuiltInSampleProject();
    return [project];
  })();

  try {
    return await seedPromise;
  } finally {
    seedPromise = null;
  }
}
