import { Group, Layer, Line, Rect, Text } from 'react-konva';
import type { SnapGuide, SpacingGuide } from '@/engine/snap';
import { mmToStagePx } from '@/utils/units';

interface SnapGuidesLayerProps {
  guides: SnapGuide[];
  spacingGuides: SpacingGuide[];
  zoom: number;
}

export function SnapGuidesLayer({
  guides,
  spacingGuides,
  zoom,
}: SnapGuidesLayerProps) {
  if (guides.length === 0 && spacingGuides.length === 0) {
    return null;
  }

  const invScale = 1 / Math.max(zoom, 0.2);

  return (
    <Layer listening={false}>
      {guides.map((g) => {
        const isCenter = g.kind === 'canvas-center';
        const stroke = isCenter ? '#2D6FA3' : '#D46B2C';
        const points =
          g.orientation === 'vertical'
            ? [
                mmToStagePx(g.positionMm),
                mmToStagePx(g.startMm),
                mmToStagePx(g.positionMm),
                mmToStagePx(g.endMm),
              ]
            : [
                mmToStagePx(g.startMm),
                mmToStagePx(g.positionMm),
                mmToStagePx(g.endMm),
                mmToStagePx(g.positionMm),
              ];

        return (
          <Group key={g.id}>
            <Line
              points={points}
              stroke={stroke}
              strokeWidth={1.2 * invScale}
              dash={isCenter ? [5 * invScale, 4 * invScale] : undefined}
            />
            {g.label && (
              <Group
                x={
                  g.orientation === 'vertical'
                    ? mmToStagePx(g.positionMm) + 4 * invScale
                    : mmToStagePx(g.startMm) + 6 * invScale
                }
                y={
                  g.orientation === 'vertical'
                    ? mmToStagePx(g.startMm) + 6 * invScale
                    : mmToStagePx(g.positionMm) - 18 * invScale
                }
              >
                <Rect
                  width={g.label.length * 10 * invScale + 8 * invScale}
                  height={16 * invScale}
                  fill={stroke}
                  cornerRadius={3 * invScale}
                />
                <Text
                  x={4 * invScale}
                  y={3 * invScale}
                  text={g.label}
                  fontSize={10 * invScale}
                  fill="#FFFFFF"
                />
              </Group>
            )}
          </Group>
        );
      })}

      {spacingGuides.map((sg) => {
        const x1 =
          sg.orientation === 'horizontal'
            ? mmToStagePx(sg.fromMm)
            : mmToStagePx(sg.crossMm);
        const y1 =
          sg.orientation === 'horizontal'
            ? mmToStagePx(sg.crossMm)
            : mmToStagePx(sg.fromMm);
        const x2 =
          sg.orientation === 'horizontal'
            ? mmToStagePx(sg.toMm)
            : mmToStagePx(sg.crossMm);
        const y2 =
          sg.orientation === 'horizontal'
            ? mmToStagePx(sg.crossMm)
            : mmToStagePx(sg.toMm);
        const label = `${sg.gapMm}mm`;

        return (
          <Group key={sg.id}>
            <Line
              points={[x1, y1, x2, y2]}
              stroke="#C6463C"
              strokeWidth={1.2 * invScale}
            />
            <Group
              x={(x1 + x2) / 2 - 18 * invScale}
              y={(y1 + y2) / 2 - 8 * invScale}
            >
              <Rect
                width={36 * invScale}
                height={15 * invScale}
                fill="#C6463C"
                cornerRadius={3 * invScale}
              />
              <Text
                width={36 * invScale}
                y={2.5 * invScale}
                align="center"
                text={label}
                fontSize={9 * invScale}
                fill="#FFFFFF"
              />
            </Group>
          </Group>
        );
      })}
    </Layer>
  );
}
