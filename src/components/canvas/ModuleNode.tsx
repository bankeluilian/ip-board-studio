import type Konva from 'konva';
import { Circle, Group, Image as KonvaImage, Line, Rect, Text } from 'react-konva';
import {
  CANVAS_UI_COLORS,
  computeHeaderPillWidthPx,
  computeModuleSlotRects,
  MODULE_HEADER_HEIGHT_MM,
} from '@/engine/canvas';
import type { ImageSlot, ModuleInstance, SwatchSlot } from '@/schemas/module';
import type { Asset } from '@/schemas/project';
import { getFontStack } from '@/services/fonts';
import { resolveImageSlotUrl } from '@/utils/assetResolver';
import { computeClippedImagePlacement } from '@/utils/image';
import { mmToStagePx, ptToStagePx } from '@/utils/units';
import { useKonvaImage } from './useKonvaImage';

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

interface ImageSlotRendererProps {
  slot: ImageSlot;
  resolvedUrl?: string;
  assetWidth?: number;
  assetHeight?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  fontFamily: string;
  showLabel: boolean;
  isActiveSlot: boolean;
  onSelectSlot: () => void;
  onDoubleClickEmpty?: () => void;
}

function ImageSlotRenderer({
  slot,
  resolvedUrl,
  assetWidth,
  assetHeight,
  x,
  y,
  width,
  height,
  fontFamily,
  showLabel,
  isActiveSlot,
  onSelectSlot,
  onDoubleClickEmpty,
}: ImageSlotRendererProps) {
  const loadedImage = useKonvaImage(resolvedUrl);
  const natW = loadedImage
    ? loadedImage.naturalWidth || loadedImage.width || assetWidth || 400
    : 400;
  const natH = loadedImage
    ? loadedImage.naturalHeight || loadedImage.height || assetHeight || 400
    : 400;
  const placement = loadedImage
    ? computeClippedImagePlacement({
        naturalWidth: natW,
        naturalHeight: natH,
        slotWidth: width,
        slotHeight: height,
        fit: slot.fit,
        scale: slot.scale,
        offsetX: slot.offsetX,
        offsetY: slot.offsetY,
        cropX: slot.cropX,
        cropY: slot.cropY,
        cropWidth: slot.cropWidth,
        cropHeight: slot.cropHeight,
      })
    : null;

  const isCircleMask =
    slot.maskShape === 'circle' || slot.maskShape === 'badge-pin';
  const isKeychainMask = slot.maskShape === 'keychain-tag';

  return (
    <Group
      x={x}
      y={y}
      width={width}
      height={height}
      onMouseDown={onSelectSlot}
      onDblClick={() => {
        if (!resolvedUrl) onDoubleClickEmpty?.();
      }}
    >
      <Group
        width={width}
        height={height}
        clipFunc={(ctx) => {
          const c = ctx as unknown as Konva.Context;
          if (isCircleMask) {
            const radius = Math.max(4, Math.min(width, height) / 2 - 2);
            c.beginPath();
            c.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
            c.closePath();
          } else if (isKeychainMask) {
            drawRoundedClip(c, 3, 6, width - 6, height - 8, 12);
          } else if (slot.maskShape === 'rounded') {
            drawRoundedClip(c, 0, 0, width, height, 8);
          } else {
            drawRoundedClip(c, 0, 0, width, height, 3);
          }
        }}
      >
        <Rect x={0} y={0} width={width} height={height} fill="#F4F2ED" />

        {loadedImage && placement ? (
          <Group
            clipX={placement.clipX}
            clipY={placement.clipY}
            clipWidth={placement.clipWidth}
            clipHeight={placement.clipHeight}
          >
            <KonvaImage
              image={loadedImage}
              x={placement.x}
              y={placement.y}
              width={placement.width}
              height={placement.height}
              opacity={slot.opacity}
            />
          </Group>
        ) : (
          <Group listening={false}>
            <Line
              points={[10, 10, width - 10, height - 10]}
              stroke="#E5E2D9"
              strokeWidth={0.8}
              dash={[4, 4]}
            />
            <Line
              points={[width - 10, 10, 10, height - 10]}
              stroke="#E5E2D9"
              strokeWidth={0.8}
              dash={[4, 4]}
            />
            <Text
              x={8}
              y={height / 2 - 14}
              width={Math.max(12, width - 16)}
              text={slot.label}
              fontSize={9.5}
              fontStyle="bold"
              fontFamily={fontFamily}
              fill="#6E7178"
              align="center"
            />
            <Text
              x={8}
              y={height / 2 + 2}
              width={Math.max(12, width - 16)}
              text="双击上传或从素材库拖入"
              fontSize={7.8}
              fontFamily={fontFamily}
              fill="#9A9CA2"
              align="center"
              ellipsis
            />
          </Group>
        )}
      </Group>

      {/* Silhouette Mask Outline */}
      {isCircleMask ? (
        <Circle
          listening={false}
          x={width / 2}
          y={height / 2}
          radius={Math.max(4, Math.min(width, height) / 2 - 2)}
          stroke={
            isActiveSlot
              ? '#C85F34'
              : slot.maskShape === 'badge-pin'
                ? '#C99E52'
                : '#D5D2CA'
          }
          strokeWidth={isActiveSlot ? 1.8 : slot.maskShape === 'badge-pin' ? 2.2 : 1}
        />
      ) : isKeychainMask ? (
        <Group listening={false}>
          <Rect
            x={3}
            y={6}
            width={Math.max(8, width - 6)}
            height={Math.max(8, height - 8)}
            cornerRadius={12}
            stroke={isActiveSlot ? '#C85F34' : '#C8C5BD'}
            strokeWidth={isActiveSlot ? 1.6 : 1.2}
          />
          <Circle
            x={width / 2}
            y={9}
            radius={3.5}
            fill="#FAF8F4"
            stroke="#C99E52"
            strokeWidth={1.5}
          />
        </Group>
      ) : (
        <Rect
          listening={false}
          x={0}
          y={0}
          width={width}
          height={height}
          stroke={isActiveSlot ? '#C85F34' : '#E2DFD7'}
          strokeWidth={isActiveSlot ? 1.5 : 0.8}
          cornerRadius={slot.maskShape === 'rounded' ? 8 : 3}
        />
      )}

      {showLabel && (slot.caption || slot.label) && (
        <Group x={4} y={Math.max(4, height - 17)} listening={false}>
          <Rect
            width={Math.min(
              Math.max(24, width - 8),
              (slot.caption || slot.label).length * 6.8 + 14,
            )}
            height={13}
            fill="rgba(255,255,255,0.9)"
            stroke="rgba(0,0,0,0.06)"
            strokeWidth={0.5}
            cornerRadius={2}
          />
          <Text
            x={5}
            y={2.5}
            width={Math.max(12, width - 18)}
            text={slot.caption || slot.label}
            fontSize={7.8}
            fontFamily={fontFamily}
            fill={CANVAS_UI_COLORS.secondary}
            ellipsis
            wrap="none"
          />
        </Group>
      )}
    </Group>
  );
}

interface ModuleNodeProps {
  module: ModuleInstance;
  assets: Asset[];
  isSelected: boolean;
  isAlignmentKey?: boolean;
  activeSlotId: string | null;
  registerNode: (id: string, node: Konva.Group | null) => void;
  onSelect: (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => void;
  onSlotActivate: (slotId: string) => void;
  onDragStart?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onTransform?: (e: Konva.KonvaEventObject<Event>) => void;
  onTransformEnd: (e: Konva.KonvaEventObject<Event>) => void;
  onDoubleClickText?: (moduleId: string, slotId: string) => void;
  onDoubleClickEmptyImage?: (moduleId: string, slotId: string) => void;
  onContextMenu?: (moduleId: string, clientX: number, clientY: number) => void;
}

export function ModuleNode({
  module,
  assets,
  isSelected,
  isAlignmentKey,
  activeSlotId,
  registerNode,
  onSelect,
  onSlotActivate,
  onDragStart,
  onDragMove,
  onDragEnd,
  onTransform,
  onTransformEnd,
  onDoubleClickText,
  onDoubleClickEmptyImage,
  onContextMenu,
}: ModuleNodeProps) {
  if (!module.visible) return null;

  const x = mmToStagePx(module.xMm);
  const y = mmToStagePx(module.yMm);
  const w = mmToStagePx(module.widthMm);
  const h = mmToStagePx(module.heightMm);
  const cx = w / 2;
  const cy = h / 2;
  const radiusPx = mmToStagePx(module.style.borderRadiusMm);
  const borderPx = mmToStagePx(module.style.borderWidthMm);
  const padPx = mmToStagePx(module.internalPaddingMm);

  const slotRects = computeModuleSlotRects(module);
  const swatchRects = slotRects.filter((s) => s.slot.type === 'swatch');
  const hasSwatches =
    swatchRects.length > 0 && module.internalLayout === 'swatch-row';
  const ratioBarReserve = hasSwatches ? 9 : 0;

  return (
    <Group
      ref={(node) => registerNode(module.id, node)}
      id={module.id}
      name="board-module"
      x={x + cx}
      y={y + cy}
      offsetX={cx}
      offsetY={cy}
      width={w}
      height={h}
      rotation={module.rotation}
      opacity={module.style.opacity}
      draggable={!module.locked}
      onMouseDown={onSelect}
      onTouchStart={onSelect}
      onContextMenu={(e) => {
        e.evt.preventDefault();
        onSelect(e);
        onContextMenu?.(module.id, e.evt.clientX, e.evt.clientY);
      }}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransform={onTransform}
      onTransformEnd={onTransformEnd}
    >
      {/* Card Frame */}
      <Rect
        x={0}
        y={0}
        width={w}
        height={h}
        fill={module.style.backgroundColor}
        stroke={isAlignmentKey ? '#117A73' : isSelected ? '#C85F34' : module.style.borderColor}
        strokeWidth={isAlignmentKey ? Math.max(3, borderPx) : isSelected ? Math.max(1.5, borderPx) : borderPx}
        cornerRadius={radiusPx}
        shadowEnabled={module.style.shadowEnabled}
        shadowColor="#000000"
        shadowBlur={module.style.shadowBlur}
        shadowOpacity={module.style.shadowOpacity}
        shadowOffsetY={2}
      />

      {/* Clipped Module Content */}
      <Group
        x={0}
        y={0}
        width={w}
        height={h}
        clipFunc={(ctx) =>
          drawRoundedClip(ctx as unknown as Konva.Context, 0, 0, w, h, radiusPx)
        }
      >
        {module.showHeader && (
          <Group listening={false}>
            {module.style.headerStyle === 'bar' && (
              <>
                <Rect
                  x={padPx}
                  y={padPx + 2}
                  width={mmToStagePx(1.2)}
                  height={Math.max(8, mmToStagePx(MODULE_HEADER_HEIGHT_MM) - 6)}
                  fill={module.style.accentColor}
                  cornerRadius={1}
                />
                <Text
                  x={padPx + mmToStagePx(2.8)}
                  y={padPx + 1}
                  width={Math.max(16, w - padPx * 2 - mmToStagePx(3))}
                  text={module.name}
                  fontSize={ptToStagePx(module.style.titleFontSizePt)}
                  fontStyle="bold"
                  fontFamily={getFontStack(module.style.titleFontFamily)}
                  fill={module.style.titleColor}
                  ellipsis
                  wrap="none"
                />
              </>
            )}

            {module.style.headerStyle === 'pill' && (() => {
              const titleFontPx = Math.max(
                8,
                ptToStagePx(module.style.titleFontSizePt) * 0.88,
              );
              const pillW = computeHeaderPillWidthPx(
                module.name,
                titleFontPx,
                w - padPx * 2,
              );
              return (
                <>
                  <Rect
                    x={padPx}
                    y={padPx}
                    width={pillW}
                    height={Math.max(13, mmToStagePx(MODULE_HEADER_HEIGHT_MM) - 4)}
                    fill={module.style.accentColor}
                    cornerRadius={3}
                  />
                  <Text
                    x={padPx + 6}
                    y={padPx + 2.5}
                    width={Math.max(16, pillW - 12)}
                    text={module.name}
                    fontSize={titleFontPx}
                    fontStyle="bold"
                    fontFamily={getFontStack(module.style.titleFontFamily)}
                    fill="#FFFFFF"
                    ellipsis
                    wrap="none"
                  />
                </>
              );
            })()}

            {(module.style.headerStyle === 'underline' ||
              module.style.headerStyle === 'minimal') && (
              <>
                <Text
                  x={padPx}
                  y={padPx + 1}
                  width={Math.max(16, w - padPx * 2)}
                  text={module.name}
                  fontSize={ptToStagePx(module.style.titleFontSizePt)}
                  fontStyle="bold"
                  fontFamily={getFontStack(module.style.titleFontFamily)}
                  fill={module.style.titleColor}
                  ellipsis
                  wrap="none"
                />
                {module.style.headerStyle === 'underline' && (
                  <Line
                    points={[
                      padPx,
                      padPx + mmToStagePx(MODULE_HEADER_HEIGHT_MM) - 2,
                      w - padPx,
                      padPx + mmToStagePx(MODULE_HEADER_HEIGHT_MM) - 2,
                    ]}
                    stroke={module.style.accentColor}
                    strokeWidth={1}
                  />
                )}
              </>
            )}
          </Group>
        )}

        {slotRects.map((sr) => {
          const sx = mmToStagePx(sr.xMm);
          const sy = mmToStagePx(sr.yMm);
          const sw = mmToStagePx(sr.widthMm);
          const sh =
            mmToStagePx(sr.heightMm) -
            (sr.slot.type === 'swatch' ? ratioBarReserve : 0);
          const slot = sr.slot;
          const isSlotActive = isSelected && activeSlotId === slot.id;

          if (slot.type === 'image') {
            const resolvedUrl = resolveImageSlotUrl(slot, assets);
            const matchedAsset = slot.assetId
              ? assets.find((a) => a.id === slot.assetId)
              : undefined;
            return (
              <ImageSlotRenderer
                key={slot.id}
                slot={slot}
                resolvedUrl={resolvedUrl}
                assetWidth={matchedAsset?.width}
                assetHeight={matchedAsset?.height}
                x={sx}
                y={sy}
                width={sw}
                height={sh}
                fontFamily={getFontStack(module.style.titleFontFamily)}
                showLabel={module.showSlotLabels}
                isActiveSlot={isSlotActive}
                onSelectSlot={() => onSlotActivate(slot.id)}
                onDoubleClickEmpty={() => onDoubleClickEmptyImage?.(module.id, slot.id)}
              />
            );
          }

          if (slot.type === 'text') {
            const labelH = module.showSlotLabels ? 11 : 0;
            return (
              <Group
                key={slot.id}
                x={sx}
                y={sy}
                width={sw}
                height={sh}
                onMouseDown={() => onSlotActivate(slot.id)}
                onDblClick={() => onDoubleClickText?.(module.id, slot.id)}
              >
                {isSlotActive && (
                  <Rect
                    x={-2}
                    y={-2}
                    width={sw + 4}
                    height={sh + 4}
                    stroke="#C85F34"
                    strokeWidth={0.8}
                    dash={[3, 2]}
                    cornerRadius={2}
                  />
                )}
                {module.showSlotLabels && (
                  <Text
                    x={0}
                    y={0}
                    width={sw}
                    text={slot.label}
                    fontSize={7.5}
                    fontStyle="bold"
                    fontFamily={getFontStack(slot.fontFamily)}
                    fill={CANVAS_UI_COLORS.muted}
                    wrap="none"
                    ellipsis
                  />
                )}
                <Text
                  x={0}
                  y={labelH}
                  width={sw}
                  height={Math.max(8, sh - labelH)}
                  text={slot.text}
                  fontSize={ptToStagePx(slot.fontSizePt)}
                  fontStyle={
                    slot.fontWeight === '600' || slot.fontWeight === '700'
                      ? 'bold'
                      : 'normal'
                  }
                  fontFamily={getFontStack(slot.fontFamily)}
                  fill={slot.color}
                  lineHeight={slot.lineHeight}
                  letterSpacing={slot.letterSpacing}
                  align={slot.align}
                  ellipsis
                />
              </Group>
            );
          }

          // Swatch slot with optional CMYK & ratio percentage
          const textReserve = slot.cmyk ? 30 : 22;
          const chipH = Math.max(10, sh - textReserve);
          const lines = [
            `${slot.name}${slot.ratioPct ? ` ${slot.ratioPct}%` : ''}`,
            slot.hex,
          ];
          if (slot.cmyk) lines.push(slot.cmyk);

          return (
            <Group
              key={slot.id}
              x={sx}
              y={sy}
              width={sw}
              height={sh}
              onMouseDown={() => onSlotActivate(slot.id)}
            >
              <Rect
                x={0}
                y={0}
                width={sw}
                height={chipH}
                fill={slot.hex}
                stroke="rgba(0,0,0,0.08)"
                strokeWidth={0.8}
                cornerRadius={3}
              />
              <Text
                x={0}
                y={chipH + 3}
                width={sw}
                text={lines.join('\n')}
                fontSize={7.2}
                fontFamily={getFontStack(module.style.titleFontFamily)}
                fill="#45484F"
                lineHeight={1.2}
                ellipsis
              />
            </Group>
          );
        })}

        {/* Swatch Proportional Bar */}
        {hasSwatches && (() => {
          const first = swatchRects[0];
          const last = swatchRects[swatchRects.length - 1];
          const barX = mmToStagePx(first.xMm);
          const barW = mmToStagePx(last.xMm + last.widthMm - first.xMm);
          const barY = mmToStagePx(first.yMm + first.heightMm) - 6;
          const swatches = swatchRects.map((s) => s.slot as SwatchSlot);
          const totalRatio = swatches.reduce((acc, s) => acc + (s.ratioPct ?? 1), 0);
          let cursor = barX;
          return swatches.map((sw) => {
            const segW = ((sw.ratioPct ?? 1) / Math.max(1, totalRatio)) * barW;
            const segX = cursor;
            cursor += segW;
            return (
              <Rect
                key={`bar-${sw.id}`}
                x={segX}
                y={barY}
                width={Math.max(1, segW)}
                height={4}
                fill={sw.hex}
              />
            );
          });
        })()}
      </Group>

      {/* Lock & Group indicators */}
      {module.locked && (
        <Group x={w - 22} y={4} listening={false}>
          <Rect width={18} height={13} fill={CANVAS_UI_COLORS.ink} opacity={0.78} cornerRadius={2} />
          <Text width={18} y={2.5} align="center" text="锁" fontSize={8} fill="#FFFFFF" />
        </Group>
      )}
      {module.groupId && (
        <Group x={w - (module.locked ? 44 : 24)} y={4} listening={false}>
          <Rect width={20} height={13} fill="#C85F34" opacity={0.85} cornerRadius={2} />
          <Text width={20} y={2.5} align="center" text="组" fontSize={8} fill="#FFFFFF" />
        </Group>
      )}
    </Group>
  );
}
