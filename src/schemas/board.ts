import { z } from 'zod';
import { ModuleInstanceSchema } from './module';

export const BoardSizePresetSchema = z.enum([
  'A3_PORTRAIT',
  'A3_LANDSCAPE',
  'A4_PORTRAIT',
  'A4_LANDSCAPE',
  'CUSTOM',
]);

export const DecorativeStyleSchema = z.enum([
  'none',
  'corner-ticks',
  'editorial-lines',
  'tech-grid',
  'guochao-frame',
]);

export type DecorativeStyle = z.infer<typeof DecorativeStyleSchema>;

export const BoardSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  order: z.number().int().min(0),
  title: z.string().min(1),
  role: z.string().default('IP 展示板'),
  sizePreset: BoardSizePresetSchema.default('A3_PORTRAIT'),
  widthMm: z.number().min(50).max(2000).default(297),
  heightMm: z.number().min(50).max(2000).default(420),
  dpi: z.number().int().min(72).max(600).default(300),
  backgroundColor: z.string().default('#FAF8F4'),
  safeMarginMm: z.number().min(0).max(50).default(10),
  gridSpacingMm: z.number().min(1).max(30).default(4),
  bleedMm: z.number().min(0).max(15).default(0),
  showCropMarks: z.boolean().default(false),
  showGrid: z.boolean().default(true),
  showSafeMargin: z.boolean().default(true),
  snapEnabled: z.boolean().default(true),
  showBoardHeader: z.boolean().default(true),
  headerTitle: z.string().default('IP CHARACTER DESIGN BOARD'),
  headerSubtitle: z.string().default('MODULAR VISUAL SPECIFICATION · 01'),
  decorativeStyle: DecorativeStyleSchema.default('editorial-lines'),
  modules: z.array(ModuleInstanceSchema).default([]),
  thumbnailDataUrl: z.string().optional(),
  layoutReferenceAssetId: z.string().optional(),
  generationCopy: z.string().optional(),
});

export type Board = z.infer<typeof BoardSchema>;
