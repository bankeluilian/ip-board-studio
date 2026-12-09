import Konva from 'konva';
import {
  computeHeaderPillWidthPx,
  computeModuleSlotRects,
  MODULE_HEADER_HEIGHT_MM,
} from '@/engine/canvas';
import {
  buildBoardPrompt,
  buildLayoutBlueprint,
  sanitizeLayoutText,
  stripBoardContentForLayout,
} from '@/engine/promptBuilder';
import { ensureBoardFonts } from '@/engine/fontCheck';
import { getCharacterReference, getLayoutReference, type GenerationImage } from '@/engine/generation';
import type { jsPDF as PdfDocument } from 'jspdf';
import type { Board } from '@/schemas/board';
import type { ImageSlot, ModuleInstance, SwatchSlot } from '@/schemas/module';
import {
  ProjectExportBundleSchema,
  ProjectSchema,
  type Asset,
  type Project,
  type Theme,
} from '@/schemas/project';
import { getFontStack } from '@/services/fonts';
import { saveImportedProjectBundle } from '@/services/storage';
import { resolveImageSlotUrl } from '@/utils/assetResolver';
import { computeClippedImagePlacement } from '@/utils/image';
import { writePngDpi } from '@/utils/png';
import { mmToExportPx, mmToStagePx, ptToStagePx, SCREEN_DPI } from '@/utils/units';

const WIREFRAME_SLOT_STYLE = { fill: '#F2F2F2', stroke: '#BABABA', strokeWidth: 0.8 };

async function loadKonvaImagesForBoard(
  board: Board,
  assets: Asset[],
): Promise<Map<string, HTMLImageElement>> {
  const urls = new Set<string>();
  for (const mod of board.modules) {
    if (!mod.visible) continue;
    for (const slot of mod.slots) {
      if (slot.type === 'image') {
        const resolved = resolveImageSlotUrl(slot, assets);
        if (resolved) urls.add(resolved);
      }
    }
  }

  const imageMap = new Map<string, HTMLImageElement>();
  await Promise.all(
    Array.from(urls).map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new window.Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            imageMap.set(url, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        }),
    ),
  );
  return imageMap;
}

function drawRoundedClip(
  ctx: Konva.Context,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const cr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + cr, y);
  ctx.lineTo(x + w - cr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr);
  ctx.lineTo(x + w, y + h - cr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  ctx.lineTo(x + cr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr);
  ctx.lineTo(x, y + cr);
  ctx.quadraticCurveTo(x, y, x + cr, y);
  ctx.closePath();
}

function addImageSlotToGroup(
  parent: Konva.Group,
  slot: ImageSlot,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  mod: ModuleInstance,
  imageMap: Map<string, HTMLImageElement>,
  assets: Asset[],
  layoutOnly = false,
) {
  const slotGroup = new Konva.Group({
    x: sx,
    y: sy,
    width: sw,
    height: sh,
    clipFunc: (ctx) => {
      if (slot.maskShape === 'circle' || slot.maskShape === 'badge-pin') {
        const radius = Math.min(sw, sh) / 2 - 2;
        ctx.beginPath();
        ctx.arc(sw / 2, sh / 2, Math.max(4, radius), 0, Math.PI * 2);
        ctx.closePath();
      } else if (slot.maskShape === 'keychain-tag') {
        drawRoundedClip(ctx, 3, 6, sw - 6, sh - 8, 12);
      } else if (slot.maskShape === 'rounded') {
        drawRoundedClip(ctx, 0, 0, sw, sh, 8);
      } else {
        drawRoundedClip(ctx, 0, 0, sw, sh, 3);
      }
    },
  });

  slotGroup.add(
    new Konva.Rect({
      x: 0,
      y: 0,
      width: sw,
      height: sh,
      fill: layoutOnly ? WIREFRAME_SLOT_STYLE.fill : '#F4F2ED',
    }),
  );

  const resolvedUrl = resolveImageSlotUrl(slot, assets);
  const matchedAsset = slot.assetId
    ? assets.find((a) => a.id === slot.assetId)
    : undefined;
  const loadedImg = resolvedUrl ? imageMap.get(resolvedUrl) : undefined;
  if (loadedImg) {
    const placement = computeClippedImagePlacement({
      naturalWidth:
        loadedImg.naturalWidth || loadedImg.width || matchedAsset?.width || 400,
      naturalHeight:
        loadedImg.naturalHeight || loadedImg.height || matchedAsset?.height || 400,
      slotWidth: sw,
      slotHeight: sh,
      fit: slot.fit,
      scale: slot.scale,
      offsetX: slot.offsetX,
      offsetY: slot.offsetY,
      cropX: slot.cropX,
      cropY: slot.cropY,
      cropWidth: slot.cropWidth,
      cropHeight: slot.cropHeight,
    });

    const imageClipGroup = new Konva.Group({
      clipX: placement.clipX,
      clipY: placement.clipY,
      clipWidth: placement.clipWidth,
      clipHeight: placement.clipHeight,
    });
    imageClipGroup.add(
      new Konva.Image({
        image: loadedImg,
        x: placement.x,
        y: placement.y,
        width: placement.width,
        height: placement.height,
        opacity: slot.opacity,
      }),
    );
    slotGroup.add(imageClipGroup);
  } else if (!layoutOnly) {
    if (sw > 24 && sh > 24) {
      slotGroup.add(
        new Konva.Line({
          points: [8, 8, sw - 8, sh - 8],
          stroke: '#E2E4E9',
          strokeWidth: 0.7,
          dash: [4, 4],
        }),
      );
      slotGroup.add(
        new Konva.Line({
          points: [sw - 8, 8, 8, sh - 8],
          stroke: '#E2E4E9',
          strokeWidth: 0.7,
          dash: [4, 4],
        }),
      );
    }
    slotGroup.add(
      new Konva.Text({
        x: 4,
        y: 4,
        width: Math.max(12, sw - 8),
        height: Math.max(12, sh - 8),
        text: slot.label,
        fontSize: 9.5,
        fontFamily: getFontStack(mod.style.titleFontFamily),
        fill: '#5F646D',
        align: 'center',
        verticalAlign: 'middle',
        ellipsis: true,
      }),
    );
  }

  parent.add(slotGroup);

  // Outer silhouette border & optional badge/keychain hardware preview
  if (slot.maskShape === 'circle' || slot.maskShape === 'badge-pin') {
    const r = Math.max(4, Math.min(sw, sh) / 2 - 2);
    parent.add(
      new Konva.Circle({
        x: sx + sw / 2,
        y: sy + sh / 2,
        radius: r,
        stroke: layoutOnly
          ? WIREFRAME_SLOT_STYLE.stroke
          : slot.maskShape === 'badge-pin' ? '#C99E52' : '#D2CFC7',
        strokeWidth: slot.maskShape === 'badge-pin' ? 2.2 : 1,
        listening: false,
      }),
    );
  } else if (slot.maskShape === 'keychain-tag') {
    parent.add(
      new Konva.Rect({
        x: sx + 3,
        y: sy + 6,
        width: Math.max(8, sw - 6),
        height: Math.max(8, sh - 8),
        cornerRadius: 12,
        stroke: layoutOnly ? WIREFRAME_SLOT_STYLE.stroke : '#C8C5BD',
        strokeWidth: 1.2,
        listening: false,
      }),
    );
    parent.add(
      new Konva.Circle({
        x: sx + sw / 2,
        y: sy + 9,
        radius: 3.5,
        fill: layoutOnly ? '#FFFFFF' : '#FAF8F4',
        stroke: layoutOnly ? WIREFRAME_SLOT_STYLE.stroke : '#C99E52',
        strokeWidth: 1.5,
        listening: false,
      }),
    );
  } else {
    parent.add(
      new Konva.Rect({
        x: sx,
        y: sy,
        width: sw,
        height: sh,
        stroke: layoutOnly ? WIREFRAME_SLOT_STYLE.stroke : '#E3E0D8',
        strokeWidth: 0.8,
        cornerRadius: slot.maskShape === 'rounded' ? 8 : 3,
        listening: false,
      }),
    );
  }

  if (!layoutOnly && mod.showSlotLabels && (slot.caption || slot.label)) {
    const badgeText = slot.caption || slot.label;
    parent.add(
      new Konva.Rect({
        x: sx + 4,
        y: sy + sh - 17,
        width: Math.min(sw - 8, badgeText.length * 6.8 + 12),
        height: 13,
        fill: 'rgba(255,255,255,0.88)',
        cornerRadius: 2,
      }),
    );
    parent.add(
      new Konva.Text({
        x: sx + 8,
        y: sy + sh - 15,
        width: Math.max(12, sw - 16),
        text: badgeText,
        fontSize: 8,
        fontFamily: getFontStack(mod.style.titleFontFamily),
        fill: '#474A52',
        ellipsis: true,
        wrap: 'none',
      }),
    );
  }
}

function addModuleToLayer(
  layer: Konva.Layer,
  mod: ModuleInstance,
  imageMap: Map<string, HTMLImageElement>,
  assets: Asset[],
  bleedOffsetPx: number,
  layoutOnly = false,
) {
  const x = mmToStagePx(mod.xMm) + bleedOffsetPx;
  const y = mmToStagePx(mod.yMm) + bleedOffsetPx;
  const w = mmToStagePx(mod.widthMm);
  const h = mmToStagePx(mod.heightMm);
  const cx = w / 2;
  const cy = h / 2;

  const group = new Konva.Group({
    x: x + cx,
    y: y + cy,
    offsetX: cx,
    offsetY: cy,
    width: w,
    height: h,
    rotation: mod.rotation,
    opacity: layoutOnly ? 1 : mod.style.opacity,
  });

  const radiusPx = mmToStagePx(mod.style.borderRadiusMm);
  const borderPx = mmToStagePx(mod.style.borderWidthMm);

  group.add(
    new Konva.Rect({
      x: 0,
      y: 0,
      width: w,
      height: h,
      fill: layoutOnly ? '#FFFFFF' : mod.style.backgroundColor,
      stroke: layoutOnly ? WIREFRAME_SLOT_STYLE.stroke : mod.style.borderColor,
      strokeWidth: layoutOnly ? 1.2 : borderPx,
      cornerRadius: radiusPx,
      shadowEnabled: !layoutOnly && mod.style.shadowEnabled,
      shadowColor: '#000000',
      shadowBlur: mod.style.shadowBlur,
      shadowOpacity: mod.style.shadowOpacity,
      shadowOffsetY: 2,
    }),
  );

  const contentGroup = new Konva.Group({
    x: 0,
    y: 0,
    width: w,
    height: h,
    clipFunc: (ctx) => drawRoundedClip(ctx as unknown as Konva.Context, 0, 0, w, h, radiusPx),
  });

  const padPx = mmToStagePx(mod.internalPaddingMm);

  if (mod.showHeader) {
    const headerHPx = mmToStagePx(MODULE_HEADER_HEIGHT_MM);
    const titleSizePx = ptToStagePx(mod.style.titleFontSizePt);
    const titleY = padPx + 1;

    if (layoutOnly) {
      contentGroup.add(
        new Konva.Rect({
          x: padPx,
          y: titleY,
          width: Math.max(0, w - padPx * 2),
          height: Math.max(0, headerHPx - 4),
          ...WIREFRAME_SLOT_STYLE,
          cornerRadius: 2,
        }),
      );
    } else if (mod.style.headerStyle === 'bar') {
      contentGroup.add(
        new Konva.Rect({
          x: padPx,
          y: titleY + 1,
          width: mmToStagePx(1.2),
          height: Math.max(8, headerHPx - 5),
          fill: mod.style.accentColor,
          cornerRadius: 1,
        }),
      );
      contentGroup.add(
        new Konva.Text({
          x: padPx + mmToStagePx(2.8),
          y: titleY,
          width: Math.max(16, w - padPx * 2 - mmToStagePx(3)),
          text: mod.name,
          fontSize: titleSizePx,
          fontStyle: 'bold',
          fontFamily: getFontStack(mod.style.titleFontFamily),
          fill: mod.style.titleColor,
          ellipsis: true,
          wrap: 'none',
        }),
      );
    } else if (mod.style.headerStyle === 'pill') {
      const pillFontPx = Math.max(8, titleSizePx * 0.88);
      const pillW = computeHeaderPillWidthPx(
        mod.name,
        pillFontPx,
        w - padPx * 2,
      );
      contentGroup.add(
        new Konva.Rect({
          x: padPx,
          y: titleY,
          width: pillW,
          height: Math.max(12, headerHPx - 4),
          fill: mod.style.accentColor,
          cornerRadius: 3,
        }),
      );
      contentGroup.add(
        new Konva.Text({
          x: padPx + 6,
          y: titleY + 2,
          width: Math.max(16, pillW - 12),
          text: mod.name,
          fontSize: pillFontPx,
          fontStyle: 'bold',
          fontFamily: getFontStack(mod.style.titleFontFamily),
          fill: '#FFFFFF',
          ellipsis: true,
          wrap: 'none',
        }),
      );
    } else {
      contentGroup.add(
        new Konva.Text({
          x: padPx,
          y: titleY,
          width: Math.max(16, w - padPx * 2),
          text: mod.name,
          fontSize: titleSizePx,
          fontStyle: 'bold',
          fontFamily: getFontStack(mod.style.titleFontFamily),
          fill: mod.style.titleColor,
          ellipsis: true,
          wrap: 'none',
        }),
      );
      if (mod.style.headerStyle === 'underline') {
        contentGroup.add(
          new Konva.Line({
            points: [padPx, padPx + headerHPx - 2, w - padPx, padPx + headerHPx - 2],
            stroke: mod.style.accentColor,
            strokeWidth: 1,
          }),
        );
      }
    }
  }

  const slotRects = computeModuleSlotRects(mod);
  const swatchRects = slotRects.filter((s) => s.slot.type === 'swatch');
  const hasSwatches = swatchRects.length > 0 && mod.internalLayout === 'swatch-row';
  const ratioBarReserve = hasSwatches ? 9 : 0;

  for (const sr of slotRects) {
    const sx = mmToStagePx(sr.xMm);
    const sy = mmToStagePx(sr.yMm);
    const sw = mmToStagePx(sr.widthMm);
    const sh = mmToStagePx(sr.heightMm) - (sr.slot.type === 'swatch' ? ratioBarReserve : 0);
    const slot = sr.slot;

    if (slot.type === 'image') {
      addImageSlotToGroup(
        contentGroup,
        slot,
        sx,
        sy,
        sw,
        sh,
        mod,
        imageMap,
        assets,
        layoutOnly,
      );
    } else if (slot.type === 'text') {
      const labelOffset = mod.showSlotLabels ? 11 : 0;
      if (layoutOnly) {
        contentGroup.add(
          new Konva.Rect({
            x: sx,
            y: sy,
            width: sw,
            height: Math.max(10, sh),
            ...WIREFRAME_SLOT_STYLE,
            dash: [3, 3],
            cornerRadius: 2,
          }),
        );
        continue;
      }
      if (mod.showSlotLabels) {
        contentGroup.add(
          new Konva.Text({
            x: sx,
            y: sy,
            width: sw,
            text: slot.label,
            fontSize: 7.5,
            fontStyle: 'bold',
            fontFamily: getFontStack(slot.fontFamily),
            fill: '#6b6e75',
            wrap: 'none',
            ellipsis: true,
          }),
        );
      }
      contentGroup.add(
        new Konva.Text({
          x: sx,
          y: sy + labelOffset,
          width: sw,
          height: Math.max(8, sh - labelOffset),
          text: slot.text,
          fontSize: ptToStagePx(slot.fontSizePt),
          fontStyle: slot.fontWeight === '600' || slot.fontWeight === '700' ? 'bold' : 'normal',
          fontFamily: getFontStack(slot.fontFamily),
          fill: slot.color,
          lineHeight: slot.lineHeight,
          letterSpacing: slot.letterSpacing,
          align: slot.align,
          ellipsis: true,
        }),
      );
    } else if (slot.type === 'swatch') {
      const textReserve = slot.cmyk ? 30 : 22;
      const chipH = Math.max(10, sh - textReserve);
      contentGroup.add(
        new Konva.Rect({
          x: sx,
          y: sy,
          width: sw,
          height: chipH,
          fill: layoutOnly ? WIREFRAME_SLOT_STYLE.fill : slot.hex,
          stroke: layoutOnly ? WIREFRAME_SLOT_STYLE.stroke : 'rgba(0,0,0,0.08)',
          strokeWidth: 0.7,
          cornerRadius: 3,
        }),
      );
      if (layoutOnly) continue;
      const lines = [
        `${slot.name}${slot.ratioPct ? ` ${slot.ratioPct}%` : ''}`,
        slot.hex,
      ];
      if (slot.cmyk) lines.push(slot.cmyk);
      contentGroup.add(
        new Konva.Text({
          x: sx,
          y: sy + chipH + 3,
          width: sw,
          text: lines.join('\n'),
          fontSize: 7.2,
          fontFamily: getFontStack(mod.style.titleFontFamily),
          fill: '#45484F',
          lineHeight: 1.2,
          ellipsis: true,
        }),
      );
    }
  }

  // Render proportional color ratio bar beneath swatches
  if (hasSwatches && !layoutOnly) {
    const first = swatchRects[0];
    const last = swatchRects[swatchRects.length - 1];
    const barX = mmToStagePx(first.xMm);
    const barW = mmToStagePx(last.xMm + last.widthMm - first.xMm);
    const barY = mmToStagePx(first.yMm + first.heightMm) - 6;
    const swatches = swatchRects.map((s) => s.slot as SwatchSlot);
    const totalRatio = swatches.reduce((acc, s) => acc + (s.ratioPct ?? 1), 0);
    let cursor = barX;
    for (const sw of swatches) {
      const segW = ((sw.ratioPct ?? 1) / Math.max(1, totalRatio)) * barW;
      contentGroup.add(
        new Konva.Rect({
          x: cursor,
          y: barY,
          width: Math.max(1, segW),
          height: 4,
          fill: sw.hex,
        }),
      );
      cursor += segW;
    }
  }

  group.add(contentGroup);
  layer.add(group);
}

/**
 * Render any Board cleanly offscreen using Konva at target DPI,
 * with 1:1 decorative parity, optional print bleed, and crop marks.
 */
export async function renderBoardToDataUrl(
  board: Board,
  theme: Theme,
  dpi = 300,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png',
  assets: Asset[] = [],
  options: { includeBleed?: boolean; layoutOnly?: boolean; project?: Project } = {},
): Promise<string> {
  const layoutOnly = Boolean(options.layoutOnly);
  const renderBoard = layoutOnly
    ? stripBoardContentForLayout(board, options.project)
    : board;
  const renderAssets = layoutOnly ? [] : assets;

  const bleedMm = options.includeBleed ? renderBoard.bleedMm : 0;
  const totalWidthMm = renderBoard.widthMm + bleedMm * 2;
  const totalHeightMm = renderBoard.heightMm + bleedMm * 2;
  const bleedOffsetPx = mmToStagePx(bleedMm);

  const isPng = mimeType === 'image/png';
  const logicalWidth = mmToStagePx(totalWidthMm);
  const targetPxW = mmToExportPx(totalWidthMm, dpi);
  const pixelRatio = isPng ? dpi / SCREEN_DPI : targetPxW / logicalWidth;
  // Konva truncates scaled canvas dimensions. Leave half a pixel of headroom
  // so each PNG axis lands on the independently rounded export size.
  const stageW = isPng ? (targetPxW + 0.5) / pixelRatio : logicalWidth;
  const stageH = isPng
    ? (mmToExportPx(totalHeightMm, dpi) + 0.5) / pixelRatio
    : mmToStagePx(totalHeightMm);
  const boardWpx = mmToStagePx(renderBoard.widthMm);
  const boardHpx = mmToStagePx(renderBoard.heightMm);

  const imageMap = layoutOnly
    ? new Map<string, HTMLImageElement>()
    : await loadKonvaImagesForBoard(renderBoard, renderAssets);
  // Fonts must be ready before any Konva text is rasterised, otherwise the
  // export silently falls back to whatever the browser has.
  if (!layoutOnly) await ensureBoardFonts(renderBoard, theme);
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '-99999px';
  document.body.appendChild(container);

  const stage = new Konva.Stage({
    container,
    width: stageW,
    height: stageH,
  });

  try {
    const layer = new Konva.Layer({
      clipX: 0,
      clipY: 0,
      clipWidth: stageW,
      clipHeight: stageH,
    });

    // Paper background (extends seamlessly across bleed)
    layer.add(
      new Konva.Rect({
        x: 0,
        y: 0,
        width: stageW,
        height: stageH,
        fill: layoutOnly ? '#FFFFFF' : renderBoard.backgroundColor,
      }),
    );

    const marginPx = mmToStagePx(renderBoard.safeMarginMm);
    const decorativeStyle = layoutOnly ? 'none' : renderBoard.decorativeStyle;

    // Decorative 1:1 parity
    if (decorativeStyle === 'guochao-frame') {
      layer.add(
        new Konva.Rect({
          x: bleedOffsetPx + marginPx * 0.5,
          y: bleedOffsetPx + marginPx * 0.5,
          width: boardWpx - marginPx,
          height: boardHpx - marginPx,
          stroke: theme.accentColor,
          strokeWidth: 1.2,
          opacity: 0.45,
        }),
      );
    } else if (decorativeStyle === 'corner-ticks') {
      const x0 = bleedOffsetPx + marginPx;
      const y0 = bleedOffsetPx + marginPx;
      const x1 = bleedOffsetPx + boardWpx - marginPx;
      const y1 = bleedOffsetPx + boardHpx - marginPx;
      const tick = 14;
      const corners = [
        [x0, y0, x0 + tick, y0, x0, y0 + tick],
        [x1, y0, x1 - tick, y0, x1, y0 + tick],
        [x0, y1, x0 + tick, y1, x0, y1 - tick],
        [x1, y1, x1 - tick, y1, x1, y1 - tick],
      ];
      for (const c of corners) {
        layer.add(
          new Konva.Line({
            points: [c[0], c[1], c[2], c[3]],
            stroke: theme.primaryColor,
            strokeWidth: 1.2,
            opacity: 0.55,
          }),
        );
        layer.add(
          new Konva.Line({
            points: [c[0], c[1], c[4], c[5]],
            stroke: theme.primaryColor,
            strokeWidth: 1.2,
            opacity: 0.55,
          }),
        );
      }
    } else if (decorativeStyle === 'tech-grid') {
      const step = mmToStagePx(20);
      for (let gx = step; gx < boardWpx; gx += step) {
        layer.add(
          new Konva.Line({
            points: [bleedOffsetPx + gx, bleedOffsetPx, bleedOffsetPx + gx, bleedOffsetPx + boardHpx],
            stroke: 'rgba(53,109,158,0.1)',
            strokeWidth: 0.6,
          }),
        );
      }
      for (let gy = step; gy < boardHpx; gy += step) {
        layer.add(
          new Konva.Line({
            points: [bleedOffsetPx, bleedOffsetPx + gy, bleedOffsetPx + boardWpx, bleedOffsetPx + gy],
            stroke: 'rgba(53,109,158,0.1)',
            strokeWidth: 0.6,
          }),
        );
      }
    }

    if (decorativeStyle === 'editorial-lines' && renderBoard.showBoardHeader) {
      layer.add(
        new Konva.Line({
          points: [
            bleedOffsetPx + marginPx + mmToStagePx(1.5),
            bleedOffsetPx + marginPx + mmToStagePx(15.5),
            bleedOffsetPx + boardWpx - marginPx - mmToStagePx(1.5),
            bleedOffsetPx + marginPx + mmToStagePx(15.5),
          ],
          stroke: theme.borderColor,
          strokeWidth: 1,
        }),
      );
    }

    if (layoutOnly && renderBoard.showBoardHeader) {
      const x = bleedOffsetPx + marginPx + mmToStagePx(1.5);
      const width = Math.max(0, boardWpx - marginPx * 2 - mmToStagePx(3));
      layer.add(
        new Konva.Rect({
          x,
          y: bleedOffsetPx + marginPx + mmToStagePx(1.8),
          width,
          height: mmToStagePx(5.2),
          ...WIREFRAME_SLOT_STYLE,
          cornerRadius: 2,
        }),
        new Konva.Rect({
          x,
          y: bleedOffsetPx + marginPx + mmToStagePx(8.2),
          width: width * 0.65,
          height: mmToStagePx(3.5),
          ...WIREFRAME_SLOT_STYLE,
          cornerRadius: 2,
        }),
      );
    } else if (renderBoard.showBoardHeader) {
      layer.add(
        new Konva.Text({
          x: bleedOffsetPx + marginPx + mmToStagePx(1.5),
          y: bleedOffsetPx + marginPx + mmToStagePx(1.8),
          width: boardWpx - marginPx * 2 - mmToStagePx(3),
          text: renderBoard.headerTitle,
          fontSize: ptToStagePx(13),
          fontStyle: 'bold',
          fontFamily: getFontStack(theme.titleFont),
          fill: theme.primaryColor,
        }),
      );
      layer.add(
        new Konva.Text({
          x: bleedOffsetPx + marginPx + mmToStagePx(1.5),
          y: bleedOffsetPx + marginPx + mmToStagePx(8.2),
          width: boardWpx - marginPx * 2 - mmToStagePx(3),
          text: renderBoard.headerSubtitle,
          fontSize: ptToStagePx(7.5),
          fontFamily: getFontStack(theme.bodyFont),
          fill: theme.mutedTextColor,
          letterSpacing: 1.2,
        }),
      );
    }

    const sorted = [...renderBoard.modules]
      .filter((m) => m.visible)
      .sort((a, b) => a.zIndex - b.zIndex);

    for (const mod of sorted) {
      addModuleToLayer(
        layer,
        mod,
        imageMap,
        renderAssets,
        bleedOffsetPx,
        layoutOnly,
      );
    }

    // Print crop marks on bleed corners
    if (options.includeBleed && renderBoard.showCropMarks && bleedMm > 0) {
      const tx0 = bleedOffsetPx;
      const ty0 = bleedOffsetPx;
      const tx1 = bleedOffsetPx + boardWpx;
      const ty1 = bleedOffsetPx + boardHpx;
      const mark = Math.max(6, bleedOffsetPx * 0.85);
      const cropLines = [
        [tx0, 0, tx0, mark],
        [0, ty0, mark, ty0],
        [tx1, 0, tx1, mark],
        [stageW, ty0, stageW - mark, ty0],
        [tx0, stageH, tx0, stageH - mark],
        [0, ty1, mark, ty1],
        [tx1, stageH, tx1, stageH - mark],
        [stageW, ty1, stageW - mark, ty1],
      ];
      for (const pts of cropLines) {
        layer.add(
          new Konva.Line({
            points: pts,
            stroke: '#1F2124',
            strokeWidth: 0.7,
          }),
        );
      }
    }

    stage.add(layer);
    layer.draw();

    return stage.toDataURL({
      mimeType,
      pixelRatio,
      quality: 0.96,
    });
  } finally {
    stage.destroy();
    container.remove();
  }
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function base64ToBytes(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function dataUrlToBlob(dataUrl: string, pngDpi?: number): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const bytes = base64ToBytes(base64);
  return new Blob([pngDpi === undefined ? bytes : writePngDpi(bytes, pngDpi)], { type: mime });
}

function assetFileName(image: GenerationImage) {
  return image.name.replace(/[\\/:*?"<>|\p{Cc}]/gu, '_').trim().replace(/\.+$/, '') || '展板图片';
}

export function downloadOriginalImage(image: GenerationImage) {
  triggerBlobDownload(dataUrlToBlob(image.dataUrl), assetFileName(image));
}

function addFittedImage(doc: PdfDocument, image: GenerationImage, pageWidth: number, pageHeight: number, inset = 0) {
  const scale = Math.min((pageWidth - inset * 2) / image.width, (pageHeight - inset * 2) / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  const left = (pageWidth - width) / 2;
  const top = (pageHeight - height) / 2;
  const format = image.mimeType === 'image/jpeg' ? 'JPEG' : image.mimeType === 'image/webp' ? 'WEBP' : 'PNG';
  doc.addImage(image.dataUrl, format, left, top, width, height);
}

export async function exportFinishedBoardPdf(board: Board, image: GenerationImage) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: board.widthMm > board.heightMm ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [board.widthMm, board.heightMm],
  });
  addFittedImage(doc, image, board.widthMm, board.heightMm);
  const name = assetFileName(image).replace(/\.[^.]+$/, '');
  doc.save(`${name}_成品.pdf`);
}

export async function exportBoardAsPng(
  project: Project,
  board: Board,
  assets: Asset[],
  dpi = 300,
  includeBleed = false,
  layoutOnly = false,
) {
  const dataUrl = await renderBoardToDataUrl(
    board,
    project.theme,
    dpi,
    'image/png',
    assets,
    { includeBleed, layoutOnly, project },
  );
  const blob = dataUrlToBlob(dataUrl, dpi);
  const boardSlug = getDecoupledBoardSlug(project, board);
  const safeName = layoutOnly
    ? `展板版式参考_${boardSlug}_${dpi}dpi`
    : `${project.name}_${board.title}_${dpi}dpi`.replace(/[\\/:*?"<>|]/g, '_');
  triggerBlobDownload(blob, `${safeName}.png`);
}

export async function exportBoardsAsPdf(
  project: Project,
  boards: Board[],
  assets: Asset[],
  dpi = 200,
  includeBleed = false,
  layoutOnly = false,
) {
  if (boards.length === 0) return;
  const { jsPDF } = await import('jspdf');
  const first = boards[0];
  const firstBleed = includeBleed ? first.bleedMm : 0;
  const firstW = first.widthMm + firstBleed * 2;
  const firstH = first.heightMm + firstBleed * 2;

  const doc = new jsPDF({
    orientation: firstW > firstH ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [firstW, firstH],
  });

  for (let i = 0; i < boards.length; i++) {
    const board = boards[i];
    const b = includeBleed ? board.bleedMm : 0;
    const w = board.widthMm + b * 2;
    const h = board.heightMm + b * 2;
    if (i > 0) {
      doc.addPage([w, h], w > h ? 'landscape' : 'portrait');
    }
    const originalReference = layoutOnly ? getLayoutReference(board, assets) : undefined;
    if (originalReference) {
      addFittedImage(doc, originalReference, w, h, b);
      continue;
    }
    const imgDataUrl = await renderBoardToDataUrl(
      board,
      project.theme,
      dpi,
      'image/jpeg',
      assets,
      { includeBleed, layoutOnly, project },
    );
    doc.addImage(imgDataUrl, 'JPEG', 0, 0, w, h);
  }

  const safeName = layoutOnly
    ? `展板版式参考_${boards.length}页`
    : `${project.name}_系列展板`.replace(/[\\/:*?"<>|]/g, '_');
  doc.save(`${safeName}.pdf`);
}

function safeExportSegment(value: string): string {
  return value.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '');
}

function getDecoupledBoardSlug(
  project: Project,
  board: Board,
  fallback = '展板排版',
): string {
  const clean = sanitizeLayoutText(board.role || board.title, project, fallback);
  return safeExportSegment(clean) || fallback;
}

export async function buildSeriesBatchZip(
  project: Project,
  boards: Board[],
  assets: Asset[],
  dpi = 300,
  includeBleed = false,
  renderBoard: typeof renderBoardToDataUrl = renderBoardToDataUrl,
  layoutOnly = true,
) {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  // Keep all files at the ZIP root. The image mode affects the rendered PNG
  // and project backup, while the prompt always uses the supplied project content.
  for (let i = 0; i < boards.length; i++) {
    const board = boards[i];
    const boardSlug = getDecoupledBoardSlug(project, board);
    const prefix = `${String(i + 1).padStart(2, '0')}_${boardSlug}`;
    const originalReference = layoutOnly ? getLayoutReference(board, assets) : undefined;
    if (originalReference) {
      zip.file(`${prefix}_版式参考_${assetFileName(originalReference)}`, base64ToBytes(originalReference.dataUrl.split(',')[1]));
    } else {
      const dataUrl = await renderBoard(
        board,
        project.theme,
        dpi,
        'image/png',
        assets,
        { includeBleed, layoutOnly, project },
      );
      const pngSuffix = layoutOnly ? `版式参考_${dpi}dpi` : `${dpi}dpi`;
      zip.file(`${prefix}_${pngSuffix}.png`, writePngDpi(base64ToBytes(dataUrl.split(',')[1]), dpi));
    }

    const compiled = buildBoardPrompt(project, board, { assets });
    zip.file(`${prefix}_prompt.txt`, compiled.fullPrompt);
    zip.file(`${prefix}.layout.json`, compiled.layoutBlueprintJson);
  }

  if (!layoutOnly) {
    const bundle = ProjectExportBundleSchema.parse({
      format: 'ip-board-project-v2',
      exportedAt: new Date().toISOString(),
      project,
      assets,
    });
    zip.file('project_archive.ipboard.json', JSON.stringify(bundle, null, 2));
  }

  return {
    zip,
    filename: `展板排版批量导出_${boards.length}页.zip`,
  };
}

export async function buildGenerationMaterialsZip(
  project: Project,
  board: Board,
  assets: Asset[],
  renderBoard: typeof renderBoardToDataUrl = renderBoardToDataUrl,
) {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const byId = new Map(assets.filter((asset) => asset.projectId === project.id).map((asset) => [asset.id, asset]));
  const layoutReference = getLayoutReference(board, assets);
  const character = getCharacterReference(project, byId);

  if (layoutReference) {
    zip.file(`版式参考图/${assetFileName(layoutReference)}`, base64ToBytes(layoutReference.dataUrl.split(',')[1]));
  } else {
    const png = await renderBoard(board, project.theme, board.dpi, 'image/png', assets, { layoutOnly: true, project });
    zip.file('版式参考图/灰度排版参考.png', writePngDpi(base64ToBytes(png.split(',')[1]), board.dpi));
  }

  if (character) {
    zip.file(`角色参考图/${assetFileName(character)}`, base64ToBytes(character.dataUrl.split(',')[1]));
  }

  const included = new Set([layoutReference?.id, character?.id]);
  let index = 0;
  for (const mod of board.modules) {
    if (!mod.visible) continue;
    for (const slot of mod.slots) {
      if (slot.type !== 'image' || !slot.assetId || included.has(slot.assetId)) continue;
      const asset = byId.get(slot.assetId);
      if (!asset) continue;
      included.add(asset.id);
      index += 1;
      zip.file(`已有素材/${index}/${assetFileName(asset)}`, base64ToBytes(asset.dataUrl.split(',')[1]));
    }
  }
  zip.file('成品展板提示词.txt', buildBoardPrompt(project, board, { assets }).fullPrompt);
  return zip;
}

export async function exportGenerationMaterialsZip(project: Project, board: Board, assets: Asset[]) {
  const zip = await buildGenerationMaterialsZip(project, board, assets);
  triggerBlobDownload(await zip.generateAsync({ type: 'blob' }), `生图材料_${getDecoupledBoardSlug(project, board)}.zip`);
}

export async function exportSeriesBatchZip(
  project: Project,
  boards: Board[],
  assets: Asset[],
  dpi = 300,
  includeBleed = false,
  layoutOnly = true,
) {
  const { zip, filename } = await buildSeriesBatchZip(
    project,
    boards,
    assets,
    dpi,
    includeBleed,
    renderBoardToDataUrl,
    layoutOnly,
  );
  const content = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(content, filename);
}

export function exportProjectJson(project: Project, assets: Asset[] = []) {
  const bundle = ProjectExportBundleSchema.parse({
    format: 'ip-board-project-v2',
    exportedAt: new Date().toISOString(),
    project: ProjectSchema.parse(project),
    assets,
  });
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const safeName = project.name.replace(/[\\/:*?"<>|]/g, '_');
  triggerBlobDownload(blob, `${safeName}.ipboard.json`);
}

export function exportLayoutBlueprintJson(project: Project, board: Board) {
  const json = buildLayoutBlueprint(project, board);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const boardSlug = getDecoupledBoardSlug(project, board);
  triggerBlobDownload(blob, `展板排版蓝图_${boardSlug}.layout.json`);
}

export function exportBoardPromptTxt(project: Project, board: Board, assets: Asset[] = []) {
  const { fullPrompt } = buildBoardPrompt(project, board, { assets });
  const blob = new Blob([fullPrompt], {
    type: 'text/plain;charset=utf-8',
  });
  const boardSlug = getDecoupledBoardSlug(project, board);
  triggerBlobDownload(blob, `展板生成提示词_${boardSlug}.txt`);
}

export async function parseImportedProjectJson(
  file: File,
): Promise<{ project: Project; assets: Asset[] }> {
  const text = await file.text();
  const raw = JSON.parse(text);
  return saveImportedProjectBundle(raw);
}
