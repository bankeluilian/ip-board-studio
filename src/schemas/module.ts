import { z } from 'zod';

export const ModuleCategoryIdSchema = z.enum([
  'character',
  'profile',
  'visual',
  'expression',
  'narrative',
  'merchandise',
  'branding',
  'custom',
]);

export type ModuleCategoryId = z.infer<typeof ModuleCategoryIdSchema>;

export const InternalLayoutModeSchema = z.enum([
  'single',
  'stack',
  'row-2',
  'row-3',
  'row-5',
  'grid-2x2',
  'grid-3x2',
  'grid-4x2',
  'hero-strip',
  'split-left-image',
  'split-top-image',
  'profile-list',
  'swatch-row',
]);

export type InternalLayoutMode = z.infer<typeof InternalLayoutModeSchema>;

export const ModuleImportanceSchema = z.enum([
  'hero',
  'primary',
  'secondary',
  'detail',
]);

export type ModuleImportance = z.infer<typeof ModuleImportanceSchema>;

export const HeaderStyleSchema = z.enum([
  'bar',
  'pill',
  'underline',
  'minimal',
]);

export type HeaderStyle = z.infer<typeof HeaderStyleSchema>;

export const ImageFitSchema = z.enum(['cover', 'contain', 'fill']);
export type ImageFit = z.infer<typeof ImageFitSchema>;

export const MaskShapeSchema = z.enum([
  'none',
  'rounded',
  'circle',
  'badge-pin',
  'keychain-tag',
]);
export type MaskShape = z.infer<typeof MaskShapeSchema>;

export const TextAlignSchema = z.enum(['left', 'center', 'right']);
export type TextAlign = z.infer<typeof TextAlignSchema>;

export const FontWeightSchema = z.enum(['400', '500', '600', '700']);
export type FontWeight = z.infer<typeof FontWeightSchema>;

export const ImageSlotSchema = z.object({
  id: z.string().min(1),
  type: z.literal('image'),
  label: z.string(),
  assetId: z.string().optional(),
  /** Legacy compatibility field stripped during save/normalization */
  imageUrl: z.string().optional(),
  fit: ImageFitSchema.default('cover'),
  maskShape: MaskShapeSchema.default('none'),
  scale: z.number().min(0.2).max(4).default(1),
  offsetX: z.number().min(-1).max(1).default(0),
  offsetY: z.number().min(-1).max(1).default(0),
  cropX: z.number().min(0).max(1).default(0),
  cropY: z.number().min(0).max(1).default(0),
  cropWidth: z.number().min(0.05).max(1).default(1),
  cropHeight: z.number().min(0.05).max(1).default(1),
  opacity: z.number().min(0).max(1).default(1),
  caption: z.string().optional(),
  placeholderHint: z.string().default('上传或拖入 IP 图像'),
});

export type ImageSlot = z.infer<typeof ImageSlotSchema>;

export const TextSlotSchema = z.object({
  id: z.string().min(1),
  type: z.literal('text'),
  label: z.string(),
  text: z.string(),
  fontFamily: z.string().default('PingFang SC'),
  fontSizePt: z.number().min(6).max(96).default(10),
  fontWeight: FontWeightSchema.default('400'),
  color: z.string().default('#2A2C30'),
  lineHeight: z.number().min(1).max(2.5).default(1.45),
  letterSpacing: z.number().min(-2).max(12).default(0),
  align: TextAlignSchema.default('left'),
});

export type TextSlot = z.infer<typeof TextSlotSchema>;

export const SwatchSlotSchema = z.object({
  id: z.string().min(1),
  type: z.literal('swatch'),
  label: z.string(),
  hex: z.string().default('#D46B2C'),
  name: z.string().default('标准色'),
  cmyk: z.string().optional(),
  usage: z.string().optional(),
  ratioPct: z.number().min(1).max(100).optional(),
});

export type SwatchSlot = z.infer<typeof SwatchSlotSchema>;

export const ModuleSlotSchema = z.discriminatedUnion('type', [
  ImageSlotSchema,
  TextSlotSchema,
  SwatchSlotSchema,
]);

export type ModuleSlot = z.infer<typeof ModuleSlotSchema>;

export const ModuleStyleSchema = z.object({
  backgroundColor: z.string().default('#FFFFFF'),
  borderColor: z.string().default('#DFDDD6'),
  borderWidthMm: z.number().min(0).max(6).default(0.35),
  borderRadiusMm: z.number().min(0).max(24).default(2),
  shadowEnabled: z.boolean().default(false),
  shadowBlur: z.number().min(0).max(24).default(6),
  shadowOpacity: z.number().min(0).max(0.5).default(0.08),
  opacity: z.number().min(0.05).max(1).default(1),
  titleColor: z.string().default('#1F2124'),
  titleFontFamily: z.string().default('PingFang SC'),
  titleFontSizePt: z.number().min(7).max(48).default(11),
  accentColor: z.string().default('#D46B2C'),
  headerStyle: HeaderStyleSchema.default('bar'),
});

export type ModuleStyle = z.infer<typeof ModuleStyleSchema>;

export const ModuleInstanceSchema = z.object({
  id: z.string().min(1),
  definitionId: z.string().min(1),
  category: ModuleCategoryIdSchema,
  name: z.string().min(1),
  subtitle: z.string().optional(),
  xMm: z.number(),
  yMm: z.number(),
  widthMm: z.number().min(10),
  heightMm: z.number().min(10),
  rotation: z.number().min(-360).max(360).default(0),
  zIndex: z.number().int().default(0),
  locked: z.boolean().default(false),
  visible: z.boolean().default(true),
  groupId: z.string().optional(),
  importance: ModuleImportanceSchema.default('secondary'),
  internalLayout: InternalLayoutModeSchema.default('single'),
  internalPaddingMm: z.number().min(0).max(20).default(4),
  internalGapMm: z.number().min(0).max(16).default(3),
  showHeader: z.boolean().default(true),
  showSlotLabels: z.boolean().default(true),
  slots: z.array(ModuleSlotSchema).min(1),
  style: ModuleStyleSchema,
});

export type ModuleInstance = z.infer<typeof ModuleInstanceSchema>;

export type ModuleSlotTemplate =
  | Omit<ImageSlot, 'id'>
  | Omit<TextSlot, 'id'>
  | Omit<SwatchSlot, 'id'>;

export interface ModuleDefinition {
  id: string;
  category: ModuleCategoryId;
  name: string;
  englishName: string;
  description: string;
  icon: 'image' | 'views' | 'motion' | 'inspect' | 'text' | 'colors' | 'box' | 'sparkle';
  defaultWidthMm: number;
  defaultHeightMm: number;
  importance: ModuleImportance;
  internalLayout: InternalLayoutMode;
  showHeader?: boolean;
  showSlotLabels?: boolean;
  slots: ModuleSlotTemplate[];
  promptHint: string;
}
