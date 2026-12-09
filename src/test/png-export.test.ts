import { crc32, deflateSync, inflateSync } from 'node:zlib';
import JSZip from 'jszip';
import Konva from 'konva';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildSeriesBatchZip, exportBoardAsPng, renderBoardToDataUrl } from '@/engine/export';
import { createEmptyProject } from '@/modules/presets/samples';

const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');

function pngChunk(type: string, data: Uint8Array): Buffer {
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write(type, 4, 'ascii');
  chunk.set(data, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
  return chunk;
}

// jsdom has no canvas encoder. Use the real canvas dimensions to encode a
// grayscale PNG with valid chunks and filtered scanlines.
function stubCanvasPng(pixelsPerMeter?: number) {
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
    function (this: HTMLCanvasElement) {
      const header = Buffer.alloc(13);
      header.writeUInt32BE(this.width, 0);
      header.writeUInt32BE(this.height, 4);
      header[8] = 8;
      const chunks = [PNG_SIGNATURE, pngChunk('IHDR', header)];
      if (pixelsPerMeter !== undefined) {
        const density = Buffer.alloc(9);
        density.writeUInt32BE(pixelsPerMeter, 0);
        density.writeUInt32BE(pixelsPerMeter, 4);
        density[8] = 1;
        chunks.push(pngChunk('pHYs', density));
      }
      chunks.push(
        pngChunk('IDAT', deflateSync(Buffer.alloc((this.width + 1) * this.height))),
        pngChunk('IEND', Buffer.alloc(0)),
      );
      return `data:image/png;base64,${Buffer.concat(chunks).toString('base64')}`;
    },
  );
}

function expectPng(png: Buffer, width: number, height: number, pixelsPerMeter: number) {
  expect(png.subarray(0, 8)).toEqual(PNG_SIGNATURE);
  const chunks: { type: string; data: Buffer }[] = [];
  for (let offset = 8; offset < png.length;) {
    const dataEnd = offset + 8 + png.readUInt32BE(offset);
    expect(png.readUInt32BE(dataEnd)).toBe(crc32(png.subarray(offset + 4, dataEnd)));
    chunks.push({
      type: png.toString('ascii', offset + 4, offset + 8),
      data: png.subarray(offset + 8, dataEnd),
    });
    offset = dataEnd + 4;
  }
  expect(chunks.map((chunk) => chunk.type)).toEqual(['IHDR', 'pHYs', 'IDAT', 'IEND']);
  const [header, density, image] = chunks.map((chunk) => chunk.data);
  expect(density).toHaveLength(9);
  expect([density.readUInt32BE(0), density.readUInt32BE(4), density[8]])
    .toEqual([pixelsPerMeter, pixelsPerMeter, 1]);
  expect([header.readUInt32BE(0), header.readUInt32BE(4)]).toEqual([width, height]);
  expect(inflateSync(image)).toHaveLength((width + 1) * height);
}

describe('PNG export resolution', () => {
  afterEach(() => {
    if (vi.isFakeTimers()) {
      vi.runOnlyPendingTimers();
      vi.useRealTimers();
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('downloads a 150 DPI PNG with bleed and replaces existing resolution metadata', async () => {
    stubCanvasPng(3780);
    vi.useFakeTimers();
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:exported-png');
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = vi.fn();
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const project = createEmptyProject();
    const board = project.boards[0];
    board.bleedMm = 3;
    await exportBoardAsPng(project, board, [], 150, true, true);

    expect(createObjectURL).toHaveBeenCalledOnce();
    const [[file]] = createObjectURL.mock.calls;
    expect(file.type).toBe('image/png');
    expectPng(Buffer.from(await file.arrayBuffer()), 1789, 2516, 5906);
  });

  it('renders neutral geometry without any text or assigned palette in the layout reference', async () => {
    const project = createEmptyProject();
    const [board] = project.boards;
    board.headerTitle = '我的正式标题';
    board.backgroundColor = '#FF4400';
    const rendered: { texts: string[]; fills: (string | CanvasGradient)[] }[] = [];
    vi.spyOn(Konva.Stage.prototype, 'toDataURL').mockImplementation(function (this: Konva.Stage) {
      rendered.push({
        texts: this.find<Konva.Text>('Text').map((node) => node.text()),
        fills: this.find<Konva.Rect>('Rect').map((node) => node.fill()),
      });
      return 'data:image/png;base64,AA==';
    });

    await renderBoardToDataUrl(board, project.theme, 96, 'image/png', [], { layoutOnly: true });
    await renderBoardToDataUrl(board, project.theme, 96);

    const [wireframe, full] = rendered;
    expect(wireframe.texts).toEqual([]);
    expect(wireframe.fills.length).toBeGreaterThan(board.modules.length);
    expect(wireframe.fills.filter(Boolean).every((fill) =>
      typeof fill === 'string' && /^#([0-9a-f]{2})\1\1$/i.test(fill))).toBe(true);
    expect(full.texts).toContain('我的正式标题');
    expect(full.fills).toContain('#FF4400');
  });

  it.each([true, false])('stores a 300 DPI PNG in the batch ZIP (layoutOnly=%s)', async (layoutOnly) => {
    stubCanvasPng();
    const project = createEmptyProject();
    const { zip } = await buildSeriesBatchZip(
      project, project.boards, [], undefined, false, undefined, layoutOnly,
    );
    const exportedZip = await JSZip.loadAsync(await zip.generateAsync({ type: 'uint8array' }));

    const [pngFile] = exportedZip.file(/\.png$/);
    expect(pngFile).toBeDefined();
    expectPng(Buffer.from(await pngFile.async('uint8array')), 3508, 4961, 11811);
  });
});
