import { MM_PER_INCH } from '@/utils/units';

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const PHYS_TYPE = 0x70485973; // pHYs
const IDAT_TYPE = 0x49444154; // IDAT
const CHUNK_OVERHEAD = 12;
const PHYS_DATA_SIZE = 9;
const PHYS_CHUNK_SIZE = CHUNK_OVERHEAD + PHYS_DATA_SIZE;

function writePhysicalDimensions(view: DataView, offset: number, dpi: number) {
  const pixelsPerMeter = Math.round((dpi * 1000) / MM_PER_INCH);
  view.setUint32(offset, PHYS_DATA_SIZE);
  view.setUint32(offset + 4, PHYS_TYPE);
  view.setUint32(offset + 8, pixelsPerMeter);
  view.setUint32(offset + 12, pixelsPerMeter);
  view.setUint8(offset + 16, 1); // Unit is meters.

  const crcOffset = offset + 8 + PHYS_DATA_SIZE;
  let crc = 0xffffffff;
  for (let index = offset + 4; index < crcOffset; index++) {
    crc ^= view.getUint8(index);
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  view.setUint32(crcOffset, crc ^ 0xffffffff);
}

export function writePngDpi(png: Uint8Array<ArrayBuffer>, dpi: number): Uint8Array<ArrayBuffer> {
  if (PNG_SIGNATURE.some((byte, index) => png[index] !== byte)) return png;

  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  for (let offset = PNG_SIGNATURE.length; offset + CHUNK_OVERHEAD <= png.length;) {
    const chunkSize = view.getUint32(offset) + CHUNK_OVERHEAD;
    if (offset + chunkSize > png.length) break;
    const type = view.getUint32(offset + 4);
    if (type !== PHYS_TYPE && type !== IDAT_TYPE) {
      offset += chunkSize;
      continue;
    }

    // Replace existing metadata or insert it before the first image data chunk.
    const replacedSize = type === PHYS_TYPE ? chunkSize : 0;
    if (replacedSize === PHYS_CHUNK_SIZE) {
      writePhysicalDimensions(view, offset, dpi);
      return png;
    }

    const updated = new Uint8Array(png.length + PHYS_CHUNK_SIZE - replacedSize);
    updated.set(png.subarray(0, offset));
    updated.set(png.subarray(offset + replacedSize), offset + PHYS_CHUNK_SIZE);
    writePhysicalDimensions(new DataView(updated.buffer), offset, dpi);
    return updated;
  }

  return png;
}
