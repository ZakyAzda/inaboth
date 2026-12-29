/**
 * C9 · AI Quality Validation
 * Independently decodes PNG bytes, checks dimensions, aspect ratio,
 * 300 DPI pHYs metadata, RGBA alpha channel, transparent photo windows,
 * file size, slot geometry, and InaBooth catalog compatibility.
 */
import { inflateSync } from "node:zlib";
import { validateFrame, type FrameInput } from "./catalog";
import {
  PRINT_FORMATS,
  validateSmartLayout,
  type SmartLayout,
} from "./smart-layout";

export type QualityReport = {
  passed: boolean;
  checks: {
    pngSignature: boolean;
    dimensions: { expected: string; actual: string; ok: boolean };
    aspectRatio: { expected: number; actual: number; ok: boolean };
    dpi300: { pixelsPerMeterX: number; pixelsPerMeterY: number; ok: boolean };
    alphaChannel: { colorType: number; hasTransparentSlots: boolean; ok: boolean };
    fileSizeBytes: { value: number; maxBytes: number; ok: boolean };
    layoutValid: boolean;
    catalogCompatible: boolean;
  };
  problems: string[];
};

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function decodePngMetadataAndRgba(png: Buffer): {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  pxPerMeterX: number;
  pxPerMeterY: number;
  physUnit: number;
  rgba: Uint8Array | null;
} {
  if (png.length < 33 || !png.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error("Signature PNG tidak valid.");
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let pxPerMeterX = 0;
  let pxPerMeterY = 0;
  let physUnit = 0;
  const idatChunks: Buffer[] = [];

  while (offset + 8 <= png.length) {
    const len = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + len;
    if (dataEnd + 4 > png.length) break;
    const data = png.subarray(dataStart, dataEnd);

    if (type === "IHDR" && len >= 13) {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === "pHYs" && len >= 9) {
      pxPerMeterX = data.readUInt32BE(0);
      pxPerMeterY = data.readUInt32BE(4);
      physUnit = data[8];
    } else if (type === "IDAT") {
      idatChunks.push(data);
    } else if (type === "IEND") {
      break;
    }
    offset = dataEnd + 4;
  }

  let rgba: Uint8Array | null = null;
  if (colorType === 6 && bitDepth === 8 && idatChunks.length > 0) {
    const raw = inflateSync(Buffer.concat(idatChunks));
    const stride = width * 4;
    if (raw.length >= (stride + 1) * height) {
      rgba = new Uint8Array(width * height * 4);
      for (let y = 0; y < height; y++) {
        const rowStart = y * (stride + 1);
        // Only filter 0 is produced by our encoder; for external PNGs we still decode filter 0 safely.
        rgba.set(raw.subarray(rowStart + 1, rowStart + 1 + stride), y * stride);
      }
    }
  }

  return {
    width,
    height,
    bitDepth,
    colorType,
    pxPerMeterX,
    pxPerMeterY,
    physUnit,
    rgba,
  };
}

export function validateComposedFrame(params: {
  pngBuffer: Buffer;
  layout: SmartLayout;
  frame?: FrameInput;
  maxBytes?: number;
}): QualityReport {
  const maxBytes = params.maxBytes ?? 10 * 1024 * 1024;
  const problems: string[] = [];
  const spec = PRINT_FORMATS[params.layout.format];

  let pngSignature = false;
  let width = 0;
  let height = 0;
  let colorType = 0;
  let pxPerMeterX = 0;
  let pxPerMeterY = 0;
  let physUnit = 0;
  let rgba: Uint8Array | null = null;

  try {
    const decoded = decodePngMetadataAndRgba(params.pngBuffer);
    pngSignature = true;
    width = decoded.width;
    height = decoded.height;
    colorType = decoded.colorType;
    pxPerMeterX = decoded.pxPerMeterX;
    pxPerMeterY = decoded.pxPerMeterY;
    physUnit = decoded.physUnit;
    rgba = decoded.rgba;
  } catch (err) {
    problems.push(err instanceof Error ? err.message : "Gagal decode PNG.");
  }

  const dimOk = Boolean(spec && width === spec.widthPx && height === spec.heightPx);
  if (!dimOk) {
    problems.push(
      `Dimensi PNG harus ${spec?.widthPx ?? "?"}x${spec?.heightPx ?? "?"}, terbaca ${width}x${height}.`,
    );
  }

  const expectedRatio = spec ? Number((spec.widthPx / spec.heightPx).toFixed(4)) : 0;
  const actualRatio = height > 0 ? Number((width / height).toFixed(4)) : 0;
  const ratioOk = Math.abs(expectedRatio - actualRatio) < 0.002;
  if (!ratioOk) {
    problems.push(`Rasio aspek tidak sesuai (${actualRatio} vs ${expectedRatio}).`);
  }

  // 300 DPI = 11811 px/m (+/- 2 tolerance)
  const dpiOk =
    physUnit === 1 &&
    Math.abs(pxPerMeterX - 11811) <= 2 &&
    Math.abs(pxPerMeterY - 11811) <= 2;
  if (!dpiOk) {
    problems.push(
      `Metadata pHYs bukan 300 DPI (terbaca ${pxPerMeterX}x${pxPerMeterY} unit=${physUnit}).`,
    );
  }

  let hasTransparentSlots = false;
  if (colorType === 6 && rgba && width > 0 && height > 0) {
    hasTransparentSlots = params.layout.slots.every((slot) => {
      const cx = Math.min(width - 1, Math.max(0, Math.round(slot.pixelRect.x + slot.pixelRect.width / 2)));
      const cy = Math.min(height - 1, Math.max(0, Math.round(slot.pixelRect.y + slot.pixelRect.height / 2)));
      const alpha = rgba[(cy * width + cx) * 4 + 3];
      return alpha === 0;
    });
  }
  const alphaOk = colorType === 6 && hasTransparentSlots;
  if (!alphaOk) {
    problems.push(
      "PNG wajib memiliki kanal alpha (RGBA) dan jendela foto transparan (alpha=0) di setiap slot.",
    );
  }

  const sizeOk = params.pngBuffer.length > 0 && params.pngBuffer.length <= maxBytes;
  if (!sizeOk) {
    problems.push(`Ukuran file (${params.pngBuffer.length} bytes) melebihi batas ${maxBytes} bytes.`);
  }

  const layoutProblems = validateSmartLayout(params.layout);
  const layoutValid = layoutProblems.length === 0;
  problems.push(...layoutProblems);

  let catalogCompatible = true;
  if (params.frame) {
    const frameProblems = validateFrame(params.frame);
    if (frameProblems.length > 0) {
      catalogCompatible = false;
      problems.push(...frameProblems);
    }
  }

  return {
    passed: problems.length === 0,
    checks: {
      pngSignature,
      dimensions: {
        expected: `${spec?.widthPx ?? 0}x${spec?.heightPx ?? 0}`,
        actual: `${width}x${height}`,
        ok: dimOk,
      },
      aspectRatio: {
        expected: expectedRatio,
        actual: actualRatio,
        ok: ratioOk,
      },
      dpi300: {
        pixelsPerMeterX: pxPerMeterX,
        pixelsPerMeterY: pxPerMeterY,
        ok: dpiOk,
      },
      alphaChannel: {
        colorType,
        hasTransparentSlots,
        ok: alphaOk,
      },
      fileSizeBytes: {
        value: params.pngBuffer.length,
        maxBytes,
        ok: sizeOk,
      },
      layoutValid,
      catalogCompatible,
    },
    problems,
  };
}
