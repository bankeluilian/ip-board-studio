import { z } from 'zod';
import { BoardSchema, DecorativeStyleSchema } from './board';
import { HeaderStyleSchema, ModuleInstanceSchema } from './module';

export const ThemeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  backgroundColor: z.string().default('#FAF8F4'),
  surfaceColor: z.string().default('#FFFFFF'),
  borderColor: z.string().default('#DDDAD1'),
  primaryColor: z.string().default('#1F2124'),
  accentColor: z.string().default('#D46B2C'),
  textColor: z.string().default('#2B2D31'),
  mutedTextColor: z.string().default('#6E7178'),
  titleFont: z.string().default('PingFang SC'),
  bodyFont: z.string().default('PingFang SC'),
  titleStyle: HeaderStyleSchema.default('bar'),
  decorativeStyle: DecorativeStyleSchema.default('editorial-lines'),
  borderRadiusMm: z.number().min(0).max(20).default(2),
  borderWidthMm: z.number().min(0).max(4).default(0.35),
});

export type Theme = z.infer<typeof ThemeSchema>;

export const AssetCategorySchema = z.enum([
  'master',
  'turnaround',
  'expression',
  'pattern',
  'merchandise',
  'reference',
  'general',
]);

export type AssetCategory = z.infer<typeof AssetCategorySchema>;

export const AssetSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  name: z.string().min(1),
  category: AssetCategorySchema.default('general'),
  isMasterLocked: z.boolean().default(false),
  mimeType: z.string().default('image/png'),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
  dataUrl: z.string().min(1),
  createdAt: z.number().int(),
  finishedBoardId: z.string().optional(),
});

export type Asset = z.infer<typeof AssetSchema>;

export const IPProfileSchema = z.object({
  characterName: z.string().default('原创 IP 角色'),
  englishName: z.string().default('ORIGINAL IP'),
  identity: z.string().default('文化创意 / 品牌形象大使'),
  tagline: z.string().default('以模块化规范系统化呈现 IP 设定与文创应用'),
  primaryColors: z.array(z.string()).default(['#D46B2C', '#263440', '#F3EDE2']),
});

export type IPProfile = z.infer<typeof IPProfileSchema>;

export const TemplateCategorySchema = z.enum([
  '杂志编辑式',
  '模块网格式',
  '主视觉中心式',
  '不对称自由式',
  '国潮风',
  '手绘风',
  '科技风',
  '极简风',
]);

export type TemplateCategory = z.infer<typeof TemplateCategorySchema>;

export const TemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: TemplateCategorySchema,
  description: z.string(),
  tags: z.array(z.string()).default([]),
  isBuiltIn: z.boolean().default(true),
  theme: ThemeSchema,
  boardSizePreset: BoardSchema.shape.sizePreset.default('A3_PORTRAIT'),
  widthMm: z.number().default(297),
  heightMm: z.number().default(420),
  showBoardHeader: z.boolean().optional(),
  headerTitle: z.string().default('IP DESIGN BOARD'),
  headerSubtitle: z.string().default('TEMPLATE SPECIFICATION'),
  modules: z.array(ModuleInstanceSchema),
  createdAt: z.number().int().default(() => Date.now()),
});

export type Template = z.infer<typeof TemplateSchema>;

export const ProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  themePrompt: z.string().default('原创 IP 形象设计'),
  description: z.string().default(''),
  ipProfile: IPProfileSchema.default({
    characterName: '原创 IP 角色',
    englishName: 'ORIGINAL IP',
    identity: '文化创意 / 品牌形象大使',
    tagline: '以模块化规范系统化呈现 IP 设定与文创应用',
    primaryColors: ['#D46B2C', '#263440', '#F3EDE2'],
  }),
  masterAssetId: z.string().optional(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
  theme: ThemeSchema,
  boards: z.array(BoardSchema).min(1),
  activeBoardId: z.string().min(1),
});

export type Project = z.infer<typeof ProjectSchema>;

export const ProjectExportBundleSchema = z.object({
  format: z.literal('ip-board-project-v2'),
  exportedAt: z.string(),
  project: ProjectSchema,
  assets: z.array(AssetSchema).default([]),
});

export type ProjectExportBundle = z.infer<typeof ProjectExportBundleSchema>;
