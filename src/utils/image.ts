export interface ImageRenderGeometry {
  destX: number;
  destY: number;
  destWidth: number;
  destHeight: number;
  cropX: number;
  cropY: number;
  cropWidth: number;
  cropHeight: number;
}

export function computeImageRenderGeometry(params: {
  naturalWidth: number;
  naturalHeight: number;
  slotWidth: number;
  slotHeight: number;
  fit: 'cover' | 'contain' | 'fill';
  scale: number;
  offsetX: number;
  offsetY: number;
  cropX: number;
  cropY: number;
  cropWidth: number;
  cropHeight: number;
}): ImageRenderGeometry {
  const {
    naturalWidth,
    naturalHeight,
    slotWidth,
    slotHeight,
    fit,
    scale,
    offsetX,
    offsetY,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
  } = params;

  const baseSrcX = Math.max(0, Math.min(1, cropX)) * naturalWidth;
  const baseSrcY = Math.max(0, Math.min(1, cropY)) * naturalHeight;
  const baseSrcW = Math.max(1, Math.min(1, cropWidth) * naturalWidth);
  const baseSrcH = Math.max(1, Math.min(1, cropHeight) * naturalHeight);

  if (fit === 'fill') {
    return {
      destX: 0,
      destY: 0,
      destWidth: slotWidth,
      destHeight: slotHeight,
      cropX: baseSrcX,
      cropY: baseSrcY,
      cropWidth: baseSrcW,
      cropHeight: baseSrcH,
    };
  }

  const slotRatio = slotWidth / Math.max(1, slotHeight);
  const srcRatio = baseSrcW / Math.max(1, baseSrcH);

  if (fit === 'contain') {
    let drawW = slotWidth;
    let drawH = slotHeight;
    if (srcRatio > slotRatio) {
      drawH = slotWidth / srcRatio;
    } else {
      drawW = slotHeight * srcRatio;
    }
    const safeScale = Math.max(0.2, scale);
    drawW *= safeScale;
    drawH *= safeScale;

    const destX = (slotWidth - drawW) / 2 + offsetX * (slotWidth * 0.4);
    const destY = (slotHeight - drawH) / 2 + offsetY * (slotHeight * 0.4);

    return {
      destX,
      destY,
      destWidth: drawW,
      destHeight: drawH,
      cropX: baseSrcX,
      cropY: baseSrcY,
      cropWidth: baseSrcW,
      cropHeight: baseSrcH,
    };
  }

  // fit === 'cover': adjust crop window to match slot aspect ratio
  let viewW = baseSrcW;
  let viewH = baseSrcH;
  if (srcRatio > slotRatio) {
    viewW = baseSrcH * slotRatio;
  } else {
    viewH = baseSrcW / slotRatio;
  }

  const safeScale = Math.max(1, scale);
  viewW = viewW / safeScale;
  viewH = viewH / safeScale;

  const maxShiftX = Math.max(0, baseSrcW - viewW);
  const maxShiftY = Math.max(0, baseSrcH - viewH);

  const cx = baseSrcX + (baseSrcW - viewW) / 2 - offsetX * (maxShiftX / 2);
  const cy = baseSrcY + (baseSrcH - viewH) / 2 - offsetY * (maxShiftY / 2);

  const clampedX = Math.max(baseSrcX, Math.min(baseSrcX + maxShiftX, cx));
  const clampedY = Math.max(baseSrcY, Math.min(baseSrcY + maxShiftY, cy));

  return {
    destX: 0,
    destY: 0,
    destWidth: slotWidth,
    destHeight: slotHeight,
    cropX: clampedX,
    cropY: clampedY,
    cropWidth: Math.max(1, viewW),
    cropHeight: Math.max(1, viewH),
  };
}

export interface ClippedImagePlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  clipX: number;
  clipY: number;
  clipWidth: number;
  clipHeight: number;
}

/**
 * Convert crop-based ImageRenderGeometry into clip-group placement (without Konva `crop` rect)
 * so Chromium draws SVG and bitmap DataURLs accurately at full fidelity across all fits.
 */
export function computeClippedImagePlacement(params: {
  naturalWidth: number;
  naturalHeight: number;
  slotWidth: number;
  slotHeight: number;
  fit: 'cover' | 'contain' | 'fill';
  scale: number;
  offsetX: number;
  offsetY: number;
  cropX: number;
  cropY: number;
  cropWidth: number;
  cropHeight: number;
}): ClippedImagePlacement {
  const geom = computeImageRenderGeometry(params);
  const scaleX = geom.destWidth / Math.max(1, geom.cropWidth);
  const scaleY = geom.destHeight / Math.max(1, geom.cropHeight);
  return {
    x: geom.destX - geom.cropX * scaleX,
    y: geom.destY - geom.cropY * scaleY,
    width: params.naturalWidth * scaleX,
    height: params.naturalHeight * scaleY,
    clipX: geom.destX,
    clipY: geom.destY,
    clipWidth: geom.destWidth,
    clipHeight: geom.destHeight,
  };
}

export async function readImageFileAsDataUrl(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
}> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取图片文件失败'));
    reader.readAsDataURL(file);
  });

  const dims = await getImageDimensions(dataUrl);
  return {
    dataUrl,
    width: dims.width,
    height: dims.height,
    mimeType: file.type || 'image/png',
  };
}

export function getImageDimensions(
  src: string,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width || 400,
        height: img.naturalHeight || img.height || 400,
      });
    };
    img.onerror = () => reject(new Error('无法解析图片尺寸'));
    img.src = src;
  });
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function colorSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  const d = max - min;
  return l > 0.5 ? d / (2 - max - min) : d / (max + min);
}

export interface ExtractedImageStyleMetrics {
  dominantHex: string;
  backgroundHex: string;
  accentHex: string;
  secondaryHex: string;
  textHex: string;
  aspectRatio: number;
  estimatedWhitespaceRatio: number;
}

/**
 * Sample pixels from an image on an offscreen HTML5 Canvas to derive
 * real dominant palette, background hue, accent color, and whitespace ratio.
 */
export async function analyzeImagePaletteAndWhitespace(
  dataUrl: string,
): Promise<ExtractedImageStyleMetrics> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('无法加载参考展板图像'));
    el.src = dataUrl;
  });

  const sampleW = 96;
  const sampleH = Math.max(
    48,
    Math.round((sampleW * (img.naturalHeight || 1)) / Math.max(1, img.naturalWidth)),
  );
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dominantHex: '#D46B2C',
      backgroundHex: '#FAF8F4',
      accentHex: '#D46B2C',
      secondaryHex: '#263440',
      textHex: '#1F2124',
      aspectRatio: img.naturalWidth / Math.max(1, img.naturalHeight),
      estimatedWhitespaceRatio: 0.35,
    };
  }

  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  const buckets = new Map<
    string,
    { r: number; g: number; b: number; count: number; sat: number; lum: number }
  >();
  let lightPixels = 0;
  const totalPixels = sampleW * sampleH;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 128) continue;

    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (lum > 0.85) lightPixels++;

    // Quantize to 24-step buckets for crisp palette clustering
    const qr = Math.round(r / 24) * 24;
    const qg = Math.round(g / 24) * 24;
    const qb = Math.round(b / 24) * 24;
    const key = `${qr},${qg},${qb}`;
    const sat = colorSaturation(r, g, b);

    const existing = buckets.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count += 1;
    } else {
      buckets.set(key, { r, g, b, count: 1, sat, lum });
    }
  }

  const clusters = Array.from(buckets.values())
    .map((c) => ({
      hex: rgbToHex(c.r / c.count, c.g / c.count, c.b / c.count),
      count: c.count,
      sat: c.sat,
      lum: c.lum,
    }))
    .sort((a, b) => b.count - a.count);

  const backgroundCluster =
    clusters.find((c) => c.lum > 0.72) ?? clusters[0];
  const darkCluster =
    clusters.find((c) => c.lum < 0.35) ?? { hex: '#1F2124', count: 1, sat: 0, lum: 0.12 };
  const vibrantClusters = [...clusters]
    .filter((c) => c.sat > 0.22 && c.lum > 0.15 && c.lum < 0.85)
    .sort((a, b) => b.sat * Math.sqrt(b.count) - a.sat * Math.sqrt(a.count));

  const accent = vibrantClusters[0]?.hex ?? '#D46B2C';
  const secondary =
    vibrantClusters[1]?.hex ??
    clusters.find((c) => c.hex !== backgroundCluster?.hex && c.hex !== accent)?.hex ??
    '#4A6070';

  return {
    dominantHex: clusters[0]?.hex ?? '#FAF8F4',
    backgroundHex: backgroundCluster?.hex ?? '#FAF8F4',
    accentHex: accent,
    secondaryHex: secondary,
    textHex: darkCluster.hex,
    aspectRatio: Number((img.naturalWidth / Math.max(1, img.naturalHeight)).toFixed(2)),
    estimatedWhitespaceRatio: Number((lightPixels / Math.max(1, totalPixels)).toFixed(2)),
  };
}
