/**
 * C5 · Frame Composition Engine & 300 DPI Transparent PNG Exporter
 * Commercial-grade anti-aliased SDF renderer with pHYs 300 DPI metadata,
 * rounded photo windows, soft drop shadows, botanical/geometric ornaments,
 * and header/footer typography.
 */
import { deflateSync } from "node:zlib";
import type { Layer } from "./catalog";
import type { SmartLayout } from "./smart-layout";

export type RgbaColor = [number, number, number, number];

export function argbToRgba(argb: number, alphaOverride?: number): RgbaColor {
  const a = alphaOverride ?? ((argb >>> 24) & 255);
  const r = (argb >>> 16) & 255;
  const g = (argb >>> 8) & 255;
  const b = argb & 255;
  return [r, g, b, a];
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Encodes an RGBA pixel buffer into a valid 300 DPI PNG (pHYs = 11811 px/m).
 */
export function encodePng300Dpi(
  width: number,
  height: number,
  rgba: Uint8Array,
): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  // 300 DPI = 11811 pixels/meter
  const phys = Buffer.alloc(9);
  phys.writeUInt32BE(11811, 0);
  phys.writeUInt32BE(11811, 4);
  phys[8] = 1;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    raw.set(rgba.subarray(y * stride, y * stride + stride), rowStart + 1);
  }
  const compressed = deflateSync(raw, { level: 6 });

  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("pHYs", phys),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function blendPixel(
  buf: Uint8Array,
  width: number,
  height: number,
  x: number,
  y: number,
  [sr, sg, sb, sa]: RgbaColor,
) {
  if (x < 0 || y < 0 || x >= width || y >= height || sa <= 0) return;
  const idx = (y * width + x) * 4;
  if (sa >= 255) {
    buf[idx] = sr;
    buf[idx + 1] = sg;
    buf[idx + 2] = sb;
    buf[idx + 3] = 255;
    return;
  }
  const a = sa / 255;
  const inv = 1 - a;
  buf[idx] = Math.round(sr * a + buf[idx] * inv);
  buf[idx + 1] = Math.round(sg * a + buf[idx + 1] * inv);
  buf[idx + 2] = Math.round(sb * a + buf[idx + 2] * inv);
  buf[idx + 3] = Math.min(255, Math.round(sa + buf[idx + 3] * inv));
}

function sdfRoundedRect(
  px: number,
  py: number,
  cx: number,
  cy: number,
  hw: number,
  hh: number,
  r: number,
): number {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  const ox = Math.max(dx, 0);
  const oy = Math.max(dy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - r;
}

function fillRoundedRectAA(
  buf: Uint8Array,
  w: number,
  h: number,
  x: number,
  y: number,
  rw: number,
  rh: number,
  radius: number,
  color: RgbaColor,
) {
  const cx = x + rw / 2;
  const cy = y + rh / 2;
  const hw = rw / 2;
  const hh = rh / 2;
  const x0 = Math.max(0, Math.floor(x - 2));
  const y0 = Math.max(0, Math.floor(y - 2));
  const x1 = Math.min(w - 1, Math.ceil(x + rw + 2));
  const y1 = Math.min(h - 1, Math.ceil(y + rh + 2));
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const d = sdfRoundedRect(px, py, cx, cy, hw, hh, radius);
      const cov = 1 - smoothstep(-0.75, 0.75, d);
      if (cov > 0.01) {
        blendPixel(buf, w, h, px, py, [
          color[0],
          color[1],
          color[2],
          Math.round(color[3] * cov),
        ]);
      }
    }
  }
}

function strokeRoundedRectAA(
  buf: Uint8Array,
  w: number,
  h: number,
  x: number,
  y: number,
  rw: number,
  rh: number,
  radius: number,
  strokeWidth: number,
  color: RgbaColor,
  dashed = false,
) {
  const cx = x + rw / 2;
  const cy = y + rh / 2;
  const hw = rw / 2;
  const hh = rh / 2;
  const halfStroke = strokeWidth / 2;
  const pad = Math.ceil(strokeWidth + 3);
  const x0 = Math.max(0, Math.floor(x - pad));
  const y0 = Math.max(0, Math.floor(y - pad));
  const x1 = Math.min(w - 1, Math.ceil(x + rw + pad));
  const y1 = Math.min(h - 1, Math.ceil(y + rh + pad));

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const d = Math.abs(sdfRoundedRect(px, py, cx, cy, hw, hh, radius)) - halfStroke;
      if (d > 1.5) continue;
      if (dashed && ((Math.floor((px + py) / 14)) % 2 === 1)) continue;
      const cov = 1 - smoothstep(-0.75, 0.75, d);
      if (cov > 0.01) {
        blendPixel(buf, w, h, px, py, [
          color[0],
          color[1],
          color[2],
          Math.round(color[3] * cov),
        ]);
      }
    }
  }
}

function drawCircleAA(
  buf: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number,
  color: RgbaColor,
) {
  const x0 = Math.max(0, Math.floor(cx - radius - 2));
  const y0 = Math.max(0, Math.floor(cy - radius - 2));
  const x1 = Math.min(w - 1, Math.ceil(cx + radius + 2));
  const y1 = Math.min(h - 1, Math.ceil(cy + radius + 2));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - cy) - radius;
      const cov = 1 - smoothstep(-0.75, 0.75, d);
      if (cov > 0.01) {
        blendPixel(buf, w, h, x, y, [
          color[0],
          color[1],
          color[2],
          Math.round(color[3] * cov),
        ]);
      }
    }
  }
}

function drawEllipseAA(
  buf: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angleRad: number,
  color: RgbaColor,
) {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const bound = Math.max(rx, ry) + 3;
  const x0 = Math.max(0, Math.floor(cx - bound));
  const y0 = Math.max(0, Math.floor(cy - bound));
  const x1 = Math.min(w - 1, Math.ceil(cx + bound));
  const y1 = Math.min(h - 1, Math.ceil(cy + bound));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;
      const norm = Math.hypot(lx / rx, ly / ry);
      const d = (norm - 1) * Math.min(rx, ry);
      const cov = 1 - smoothstep(-0.8, 0.8, d);
      if (cov > 0.01) {
        blendPixel(buf, w, h, x, y, [
          color[0],
          color[1],
          color[2],
          Math.round(color[3] * cov),
        ]);
      }
    }
  }
}

function drawRichGlyph(
  buf: Uint8Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  sizePx: number,
  glyph: string,
  color: RgbaColor,
  accent2: RgbaColor,
  angleOffset = 0,
) {
  const r = Math.max(8, sizePx * 0.55);
  if (glyph === "flower" || glyph === "petal") {
    for (let i = 0; i < 5; i++) {
      const ang = angleOffset + (i * Math.PI * 2) / 5;
      drawEllipseAA(
        buf,
        w,
        h,
        cx + Math.cos(ang) * r * 0.55,
        cy + Math.sin(ang) * r * 0.55,
        r * 0.48,
        r * 0.34,
        ang,
        color,
      );
    }
    drawCircleAA(buf, w, h, cx, cy, r * 0.28, accent2);
    drawCircleAA(buf, w, h, cx, cy, r * 0.14, [255, 250, 225, color[3]]);
  } else if (glyph === "leaf") {
    // Botanical dual-leaf sprig
    drawEllipseAA(buf, w, h, cx - r * 0.28, cy - r * 0.12, r * 0.58, r * 0.24, angleOffset - 0.6, color);
    drawEllipseAA(buf, w, h, cx + r * 0.28, cy + r * 0.08, r * 0.52, r * 0.22, angleOffset + 0.55, color);
    drawEllipseAA(buf, w, h, cx, cy - r * 0.42, r * 0.44, r * 0.18, angleOffset - 1.4, accent2);
  } else if (glyph === "heart") {
    const x0 = Math.max(0, Math.floor(cx - r * 1.3));
    const y0 = Math.max(0, Math.floor(cy - r * 1.3));
    const x1 = Math.min(w - 1, Math.ceil(cx + r * 1.3));
    const y1 = Math.min(h - 1, Math.ceil(cy + r * 1.3));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const nx = (px - cx) / (r * 0.9);
        const ny = -(py - cy) / (r * 0.9) + 0.12;
        const eq = Math.pow(nx * nx + ny * ny - 1, 3) - nx * nx * ny * ny * ny;
        const cov = 1 - smoothstep(-0.08, 0.08, eq);
        if (cov > 0.01) {
          blendPixel(buf, w, h, px, py, [color[0], color[1], color[2], Math.round(color[3] * cov)]);
        }
      }
    }
  } else if (glyph === "sparkle" || glyph === "star") {
    // Smooth 4-point star
    const x0 = Math.max(0, Math.floor(cx - r * 1.2));
    const y0 = Math.max(0, Math.floor(cy - r * 1.2));
    const x1 = Math.min(w - 1, Math.ceil(cx + r * 1.2));
    const y1 = Math.min(h - 1, Math.ceil(cy + r * 1.2));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const nx = Math.abs(px - cx) / r;
        const ny = Math.abs(py - cy) / r;
        const d = Math.pow(nx, 0.55) + Math.pow(ny, 0.55) - 1;
        const cov = 1 - smoothstep(-0.08, 0.08, d);
        if (cov > 0.01) {
          blendPixel(buf, w, h, px, py, [color[0], color[1], color[2], Math.round(color[3] * cov)]);
        }
      }
    }
  } else if (glyph === "cap") {
    // Graduation cap + golden tassel
    drawEllipseAA(buf, w, h, cx, cy - r * 0.15, r * 0.95, r * 0.36, -0.1, color);
    fillRoundedRectAA(buf, w, h, cx - r * 0.45, cy - r * 0.1, r * 0.9, r * 0.45, 4, color);
    drawEllipseAA(buf, w, h, cx + r * 0.72, cy + r * 0.2, r * 0.14, r * 0.42, 0.1, accent2);
  } else if (glyph === "balloon") {
    drawEllipseAA(buf, w, h, cx, cy - r * 0.1, r * 0.65, r * 0.82, 0, color);
    drawCircleAA(buf, w, h, cx - r * 0.2, cy - r * 0.35, r * 0.15, [255, 255, 255, 160]);
    fillRoundedRectAA(buf, w, h, cx - 1, cy + r * 0.7, 2, r * 0.5, 1, accent2);
  } else if (glyph === "ribbon" || glyph === "bow") {
    drawEllipseAA(buf, w, h, cx - r * 0.48, cy, r * 0.52, r * 0.32, 0.25, color);
    drawEllipseAA(buf, w, h, cx + r * 0.48, cy, r * 0.52, r * 0.32, -0.25, color);
    drawCircleAA(buf, w, h, cx, cy, r * 0.24, accent2);
  } else if (glyph === "diamond" || glyph === "ketupat") {
    drawEllipseAA(buf, w, h, cx, cy, r * 0.75, r * 0.75, Math.PI / 4, color);
    drawEllipseAA(buf, w, h, cx, cy, r * 0.42, r * 0.42, Math.PI / 4, accent2);
  } else {
    drawCircleAA(buf, w, h, cx, cy, r * 0.45, color);
  }
}

// Compact 5x7 uppercase bitmap font for crisp title & footer rendering
const FONT_5X7: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10001", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "·": ["00000", "00000", "00000", "00100", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function drawTextCentered(
  buf: Uint8Array,
  w: number,
  h: number,
  text: string,
  centerX: number,
  centerY: number,
  scale: number,
  color: RgbaColor,
  letterSpacing = 2,
) {
  const upper = text.toUpperCase().replace(/[^A-Z0-9\-· ]/g, " ").trim();
  if (!upper) return;
  const charW = 5 * scale;
  const gap = letterSpacing * scale;
  const totalW = upper.length * charW + Math.max(0, upper.length - 1) * gap;
  const startX = centerX - totalW / 2;
  const startY = centerY - (7 * scale) / 2;

  for (let i = 0; i < upper.length; i++) {
    const glyph = FONT_5X7[upper[i]] ?? FONT_5X7[" "];
    const gx = startX + i * (charW + gap);
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === "1") {
          fillRoundedRectAA(
            buf,
            w,
            h,
            gx + col * scale,
            startY + row * scale,
            scale * 0.96,
            scale * 0.96,
            Math.max(0.5, scale * 0.2),
            color,
          );
        }
      }
    }
  }
}

function seededRand(seed: number) {
  let s = (seed || 1) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export type CompositionOptions = {
  palette: Record<string, number>;
  layers: Layer[];
  layout: SmartLayout;
  titleText?: string;
  footerText?: string;
  withSamplePhotos?: boolean;
};

/**
 * Deterministically renders the frame + transparent photo windows (or preview with sample photos).
 */
export function composeFramePng(options: CompositionOptions): {
  pngBuffer: Buffer;
  thumbnailBuffer: Buffer;
  width: number;
  height: number;
  rgba: Uint8Array;
} {
  const { width, height } = options.layout.dimensions;
  const rgba = new Uint8Array(width * height * 4);
  const paper = argbToRgba(options.palette.paper ?? 0xfff8f1e4, 255);
  const soft = argbToRgba(options.palette.soft ?? 0xffe4eadb, 255);
  const ink = argbToRgba(options.palette.ink ?? 0xff1e3528, 255);
  const accent = argbToRgba(options.palette.accent ?? 0xff3d7a55, 255);
  const accent2 = argbToRgba(options.palette.accent2 ?? 0xffc69c46, 255);

  // 1. Soft radial paper background gradient
  const cx = width / 2;
  const cy = height / 2;
  const maxDist = Math.hypot(cx, cy);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = Math.hypot(x - cx, y - cy) / maxDist;
      const mix = clamp01(t * 0.45);
      const idx = (y * width + x) * 4;
      rgba[idx] = Math.round(paper[0] * (1 - mix) + soft[0] * mix);
      rgba[idx + 1] = Math.round(paper[1] * (1 - mix) + soft[1] * mix);
      rgba[idx + 2] = Math.round(paper[2] * (1 - mix) + soft[2] * mix);
      rgba[idx + 3] = 255;
    }
  }

  // 2. Render declarative layers (paper, band, border, corner, scatter)
  for (const layer of options.layers) {
    const roleColor = options.palette[String(layer.role ?? "accent")] ?? 0xff3d7a55;

    if (layer.type === "paper") {
      const alpha = Math.round(Number(layer.opacity ?? 0.35) * 90);
      const col = argbToRgba(roleColor, alpha);
      const step = width >= 1000 ? 44 : 34;
      for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
          if (layer.pattern === "dots" || layer.pattern === "halftone") {
            drawCircleAA(rgba, width, height, x + step * 0.5, y + step * 0.5, 4, col);
          } else if (layer.pattern === "grid" || layer.pattern === "linen") {
            fillRoundedRectAA(rgba, width, height, x, y, step, 1.5, 0, col);
            fillRoundedRectAA(rgba, width, height, x, y, 1.5, step, 0, col);
          } else if (layer.pattern === "stripes") {
            fillRoundedRectAA(rgba, width, height, x, 0, 10, height, 0, col);
          } else if (layer.pattern === "checker" || layer.pattern === "gingham") {
            if (((x / step) + (y / step)) % 2 === 0) {
              fillRoundedRectAA(rgba, width, height, x, y, step, step, 0, col);
            }
          } else if (layer.pattern === "kawung" || layer.pattern === "mosaic") {
            drawCircleAA(rgba, width, height, x + step / 2, y + step / 2, step * 0.25, col);
            drawCircleAA(rgba, width, height, x + step / 2, y + step / 2, step * 0.1, [paper[0], paper[1], paper[2], alpha]);
          }
        }
      }
    } else if (layer.type === "band") {
      const bandColor = argbToRgba(roleColor, 45);
      const bandAccent = argbToRgba(roleColor, 185);
      const topH = Math.round(height * 0.068);
      const botH = Math.round(height * 0.088);
      // Soft decorative top & bottom header/footer panels
      fillRoundedRectAA(rgba, width, height, width * 0.04, height * 0.018, width * 0.92, topH - height * 0.01, 16, bandColor);
      fillRoundedRectAA(rgba, width, height, width * 0.04, height - botH - height * 0.012, width * 0.92, botH, 16, bandColor);
      // Subtle scalloped / dot accent line under top band & above footer
      const dotCount = width >= 1000 ? 18 : 10;
      for (let i = 0; i < dotCount; i++) {
        const dx = width * 0.09 + (i / (dotCount - 1)) * (width * 0.82);
        drawCircleAA(rgba, width, height, dx, height * 0.078, 3.5, bandAccent);
        drawCircleAA(rgba, width, height, dx, height - botH - height * 0.015, 3.5, bandAccent);
      }
    } else if (layer.type === "border") {
      const col = argbToRgba(roleColor, 230);
      const inset = Math.round(width * 0.024);
      const bw = Math.max(3, Math.round(width * 0.0045));
      const dashed = layer.style === "dashed" || layer.style === "stitch";
      strokeRoundedRectAA(rgba, width, height, inset, inset, width - inset * 2, height - inset * 2, 22, bw, col, dashed);
      if (layer.style === "double" || layer.style === "scallop") {
        const inset2 = inset + bw * 2.5;
        strokeRoundedRectAA(
          rgba,
          width,
          height,
          inset2,
          inset2,
          width - inset2 * 2,
          height - inset2 * 2,
          16,
          Math.max(2, bw * 0.65),
          accent2,
        );
      }
    } else if (layer.type === "corner") {
      const col = argbToRgba(roleColor, 240);
      const sizePx = Math.round(width * 0.072);
      const padX = Math.round(width * 0.075);
      const padY = Math.round(height * 0.045);
      const glyph = String(layer.glyph ?? "flower");
      drawRichGlyph(rgba, width, height, padX, padY, sizePx, glyph, col, accent2, 0);
      drawRichGlyph(rgba, width, height, width - padX, padY, sizePx, glyph, col, accent2, 0.5);
      drawRichGlyph(rgba, width, height, padX, height - padY, sizePx, glyph, col, accent2, 1.0);
      drawRichGlyph(rgba, width, height, width - padX, height - padY, sizePx, glyph, col, accent2, 1.5);
    } else if (layer.type === "scatter") {
      const col = argbToRgba(roleColor, 210);
      const count = Math.min(16, Number(layer.count ?? 10));
      const sizePx = Math.round(width * 0.036);
      const rand = seededRand(Number(layer.seed ?? 42));
      const glyph = String(layer.glyph ?? "leaf");
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0;
        const rx = side ? 0.038 + rand() * 0.022 : 0.94 + rand() * 0.022;
        const ry = 0.1 + (i / count) * 0.78 + rand() * 0.04;
        drawRichGlyph(rgba, width, height, rx * width, ry * height, sizePx, glyph, col, accent, rand() * Math.PI);
      }
    }
  }

  // 3. Render Header & Footer Typography only if explicitly provided
  const titleText = options.titleText ?? "";
  const footerText = options.footerText ?? "";
  if (titleText) {
    const titleScale = width >= 1000 ? 4.2 : 2.8;
    drawTextCentered(rgba, width, height, titleText, width / 2, height * 0.045, titleScale, ink, 2.2);
  }
  if (footerText) {
    const footerScale = width >= 1000 ? 2.8 : 2.0;
    drawTextCentered(rgba, width, height, footerText, width / 2, height * 0.945, footerScale, accent, 2.0);
  }

  // 4. Photo Slots: Soft drop shadow + crisp mat + rounded transparent cutout
  const slotRadius = Math.round(Math.min(width, height) * 0.022);
  for (const slot of options.layout.slots) {
    const { x, y, width: sw, height: sh } = slot.pixelRect;

    // Soft drop shadow
    fillRoundedRectAA(rgba, width, height, x + 4, y + 6, sw, sh, slotRadius, [ink[0], ink[1], ink[2], 32]);
    // Crisp inner mat frame
    strokeRoundedRectAA(rgba, width, height, x - 3, y - 3, sw + 6, sh + 6, slotRadius + 2, 4, ink);
    strokeRoundedRectAA(rgba, width, height, x - 7, y - 7, sw + 14, sh + 14, slotRadius + 5, 2, [accent2[0], accent2[1], accent2[2], 140]);

    const cx = x + sw / 2;
    const cy = y + sh / 2;
    const hw = sw / 2;
    const hh = sh / 2;
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(width - 1, x + sw);
    const y1 = Math.min(height - 1, y + sh);

    if (options.withSamplePhotos) {
      // Warm pastel studio portrait preview
      const palettes = [
        [232, 212, 200, 180, 196, 210],
        [210, 224, 214, 236, 210, 196],
        [222, 210, 232, 240, 218, 202],
      ];
      const pal = palettes[(slot.index - 1) % palettes.length];
      for (let py = y0; py <= y1; py++) {
        const ty = (py - y) / Math.max(1, sh);
        for (let px = x0; px <= x1; px++) {
          const d = sdfRoundedRect(px, py, cx, cy, hw, hh, slotRadius);
          if (d > 0) continue;
          const tx = (px - x) / Math.max(1, sw);
          const idx = (py * width + px) * 4;
          const r = Math.round(pal[0] * (1 - ty) + pal[3] * ty);
          const g = Math.round(pal[1] * (1 - ty) + pal[4] * ty);
          const b = Math.round(pal[2] * (1 - ty) + pal[5] * ty);

          // Soft portrait silhouette with warm tone
          const dx = tx - 0.5;
          const dyHead = (ty - 0.42) * 1.15;
          const inHead = dx * dx + dyHead * dyHead < 0.024;
          const inShoulders = (dx * dx) / 0.075 + ((ty - 0.92) * (ty - 0.92)) / 0.14 < 1 && ty > 0.56;
          if (inHead || inShoulders) {
            rgba[idx] = Math.round(ink[0] * 0.65 + r * 0.35);
            rgba[idx + 1] = Math.round(ink[1] * 0.65 + g * 0.35);
            rgba[idx + 2] = Math.round(ink[2] * 0.65 + b * 0.35);
            rgba[idx + 3] = 255;
          } else {
            rgba[idx] = r;
            rgba[idx + 1] = g;
            rgba[idx + 2] = b;
            rgba[idx + 3] = 255;
          }
        }
      }
    } else {
      // Transparent rounded window (alpha = 0)
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          const d = sdfRoundedRect(px, py, cx, cy, hw, hh, slotRadius);
          if (d <= 0) {
            const idx = (py * width + px) * 4;
            rgba[idx] = 0;
            rgba[idx + 1] = 0;
            rgba[idx + 2] = 0;
            rgba[idx + 3] = 0;
          }
        }
      }
    }
  }

  const pngBuffer = encodePng300Dpi(width, height, rgba);

  // 5. 4x downscaled thumbnail PNG
  const scale = 4;
  const tw = Math.floor(width / scale);
  const th = Math.floor(height / scale);
  const thumbRgba = new Uint8Array(tw * th * 4);
  for (let ty = 0; ty < th; ty++) {
    for (let tx = 0; tx < tw; tx++) {
      const srcIdx = (ty * scale * width + tx * scale) * 4;
      const dstIdx = (ty * tw + tx) * 4;
      thumbRgba[dstIdx] = rgba[srcIdx];
      thumbRgba[dstIdx + 1] = rgba[srcIdx + 1];
      thumbRgba[dstIdx + 2] = rgba[srcIdx + 2];
      thumbRgba[dstIdx + 3] = rgba[srcIdx + 3];
    }
  }
  const thumbnailBuffer = encodePng300Dpi(tw, th, thumbRgba);

  return { pngBuffer, thumbnailBuffer, width, height, rgba };
}
