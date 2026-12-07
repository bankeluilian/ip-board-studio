import type {
  ImageSlot,
  MaskShape,
  SwatchSlot,
  TextSlot,
} from '@/schemas/module';

export function img(
  label: string,
  placeholderHint: string,
  caption?: string,
  maskShape: MaskShape = 'none',
): Omit<ImageSlot, 'id'> {
  return {
    type: 'image',
    label,
    fit: 'cover',
    maskShape,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    cropX: 0,
    cropY: 0,
    cropWidth: 1,
    cropHeight: 1,
    opacity: 1,
    caption,
    placeholderHint,
  };
}

export function txt(
  label: string,
  text: string,
  opts: Partial<Omit<TextSlot, 'id' | 'type' | 'label' | 'text'>> = {},
): Omit<TextSlot, 'id'> {
  return {
    type: 'text',
    label,
    text,
    fontFamily: opts.fontFamily ?? 'PingFang SC',
    fontSizePt: opts.fontSizePt ?? 9.5,
    fontWeight: opts.fontWeight ?? '400',
    color: opts.color ?? '#2B2D31',
    lineHeight: opts.lineHeight ?? 1.45,
    letterSpacing: opts.letterSpacing ?? 0,
    align: opts.align ?? 'left',
  };
}

export function swatch(
  label: string,
  hex: string,
  name: string,
  cmyk?: string,
  usage?: string,
  ratioPct?: number,
): Omit<SwatchSlot, 'id'> {
  return {
    type: 'swatch',
    label,
    hex,
    name,
    cmyk,
    usage,
    ratioPct,
  };
}
