/**
 * C3 · Smart Layout Generator
 * Generates and validates structured photo slot layouts for InaBooth print formats:
 * - strip: 2 x 6 inches @ 300 DPI (600 x 1800 px)
 * - 4r:    4 x 6 inches @ 300 DPI (1200 x 1800 px)
 * Supports 1 to 6 photo slots with normalized coordinates, safe areas,
 * margins, inter-slot spacing, and overlap/bounds validation.
 */

export type PrintFormat = "strip" | "4r";

export type FormatSpec = {
  format: PrintFormat;
  label: string;
  inches: { width: number; height: number };
  dpi: 300;
  widthPx: number;
  heightPx: number;
  compatibleSlotCounts: readonly number[];
};

export const PRINT_FORMATS: Record<PrintFormat, FormatSpec> = {
  strip: {
    format: "strip",
    label: "Photo Strip 2 × 6 in (300 DPI)",
    inches: { width: 2, height: 6 },
    dpi: 300,
    widthPx: 600,
    heightPx: 1800,
    compatibleSlotCounts: [1, 2, 3, 4],
  },
  "4r": {
    format: "4r",
    label: "Photo 4R 4 × 6 in (300 DPI)",
    inches: { width: 4, height: 6 },
    dpi: 300,
    widthPx: 1200,
    heightPx: 1800,
    compatibleSlotCounts: [1, 2, 3, 4, 5, 6],
  },
};

export type NormalizedRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type LayoutSlot = NormalizedRect & {
  index: number;
  aspectRatio: number;
  pixelRect: { x: number; y: number; width: number; height: number };
};

export type SafeAreas = {
  top: NormalizedRect;
  caption: NormalizedRect;
  footer: NormalizedRect;
  margin: { top: number; right: number; bottom: number; left: number };
};

export type SmartLayout = {
  schemaVersion: "1.0";
  format: PrintFormat;
  dpi: 300;
  dimensions: { width: number; height: number };
  slotCount: number;
  spacing: { horizontal: number; vertical: number };
  slots: LayoutSlot[];
  safeAreas: SafeAreas;
  decorationZones: NormalizedRect[];
};

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function toPixelRect(
  rect: NormalizedRect,
  canvasWidth: number,
  canvasHeight: number,
) {
  return {
    x: Math.round(rect.x * canvasWidth),
    y: Math.round(rect.y * canvasHeight),
    width: Math.round(rect.width * canvasWidth),
    height: Math.round(rect.height * canvasHeight),
  };
}

/**
 * Computes a deterministic, balanced grid layout for the requested format and slot count.
 */
export function generateSmartLayout(
  format: PrintFormat,
  slotCount: number,
  options: {
    marginX?: number;
    topReserve?: number;
    footerReserve?: number;
    gapX?: number;
    gapY?: number;
    variant?: "classic" | "editorial" | "mosaic";
  } = {},
): SmartLayout {
  const spec = PRINT_FORMATS[format];
  if (!spec) {
    throw new Error(`Format tidak dikenal: ${String(format)}`);
  }
  if (!Number.isInteger(slotCount) || slotCount < 1 || slotCount > 6) {
    throw new Error("Jumlah slot foto harus antara 1 sampai 6.");
  }
  if (!spec.compatibleSlotCounts.includes(slotCount)) {
    throw new Error(
      `Format ${format} mendukung ${spec.compatibleSlotCounts.join(", ")} slot foto (diminta ${slotCount}).`,
    );
  }

  const marginX = options.marginX ?? (format === "strip" ? 0.08 : 0.06);
  const topReserve = options.topReserve ?? 0.09;
  const footerReserve = options.footerReserve ?? 0.12;
  const gapX = options.gapX ?? (format === "strip" ? 0.0 : 0.035);
  const gapY = options.gapY ?? (format === "strip" ? 0.025 : 0.028);

  const usableW = 1 - marginX * 2;
  const usableH = 1 - topReserve - footerReserve;

  // Determine grid rows & cols per format and slotCount
  let cols = 1;
  let rows = slotCount;

  if (format === "4r") {
    if (slotCount === 1) {
      cols = 1;
      rows = 1;
    } else if (slotCount === 2) {
      cols = options.variant === "editorial" ? 2 : 1;
      rows = options.variant === "editorial" ? 1 : 2;
    } else if (slotCount === 3) {
      cols = 1;
      rows = 3;
    } else if (slotCount === 4) {
      cols = 2;
      rows = 2;
    } else if (slotCount === 5 || slotCount === 6) {
      cols = 2;
      rows = 3;
    }
  }

  const slots: LayoutSlot[] = [];

  if (format === "4r" && slotCount === 5) {
    // 5-slot mosaic: 1 wide hero slot on top + 2x2 grid below
    const cellW = (usableW - gapX) / 2;
    const cellH = (usableH - gapY * 2) / 3;
    const rects: NormalizedRect[] = [
      { x: marginX, y: topReserve, width: usableW, height: cellH },
      {
        x: marginX,
        y: topReserve + cellH + gapY,
        width: cellW,
        height: cellH,
      },
      {
        x: marginX + cellW + gapX,
        y: topReserve + cellH + gapY,
        width: cellW,
        height: cellH,
      },
      {
        x: marginX,
        y: topReserve + (cellH + gapY) * 2,
        width: cellW,
        height: cellH,
      },
      {
        x: marginX + cellW + gapX,
        y: topReserve + (cellH + gapY) * 2,
        width: cellW,
        height: cellH,
      },
    ];
    rects.forEach((r, idx) => {
      const norm = {
        x: round4(r.x),
        y: round4(r.y),
        width: round4(r.width),
        height: round4(r.height),
      };
      const px = toPixelRect(norm, spec.widthPx, spec.heightPx);
      slots.push({
        index: idx + 1,
        ...norm,
        aspectRatio: round4(px.width / px.height),
        pixelRect: px,
      });
    });
  } else {
    const cellW = (usableW - gapX * (cols - 1)) / cols;
    const cellH = (usableH - gapY * (rows - 1)) / rows;

    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (idx >= slotCount) break;
        const norm: NormalizedRect = {
          x: round4(marginX + c * (cellW + gapX)),
          y: round4(topReserve + r * (cellH + gapY)),
          width: round4(cellW),
          height: round4(cellH),
        };
        const px = toPixelRect(norm, spec.widthPx, spec.heightPx);
        slots.push({
          index: idx + 1,
          ...norm,
          aspectRatio: round4(px.width / px.height),
          pixelRect: px,
        });
        idx++;
      }
    }
  }

  const captionHeight = round4(footerReserve * 0.45);
  const safeAreas: SafeAreas = {
    top: { x: round4(marginX), y: 0.02, width: round4(usableW), height: round4(topReserve - 0.03) },
    caption: {
      x: round4(marginX),
      y: round4(1 - footerReserve + 0.01),
      width: round4(usableW),
      height: captionHeight,
    },
    footer: {
      x: round4(marginX),
      y: round4(1 - footerReserve + 0.01 + captionHeight),
      width: round4(usableW),
      height: round4(footerReserve - captionHeight - 0.02),
    },
    margin: {
      top: round4(topReserve),
      right: round4(marginX),
      bottom: round4(footerReserve),
      left: round4(marginX),
    },
  };

  const decorationZones: NormalizedRect[] = [
    safeAreas.top,
    safeAreas.caption,
    safeAreas.footer,
    { x: 0.01, y: 0.01, width: round4(marginX - 0.015), height: 0.98 },
    {
      x: round4(1 - marginX + 0.005),
      y: 0.01,
      width: round4(marginX - 0.015),
      height: 0.98,
    },
  ];

  return {
    schemaVersion: "1.0",
    format,
    dpi: 300,
    dimensions: { width: spec.widthPx, height: spec.heightPx },
    slotCount: slots.length,
    spacing: { horizontal: round4(gapX), vertical: round4(gapY) },
    slots,
    safeAreas,
    decorationZones,
  };
}

/**
 * Server-side validation of a SmartLayout (bounds, slot count, spacing, and overlap).
 */
export function validateSmartLayout(layout: SmartLayout): string[] {
  const problems: string[] = [];
  const spec = PRINT_FORMATS[layout.format];
  if (!spec) {
    return [`Format layout tidak valid: ${String(layout.format)}`];
  }
  if (
    layout.dimensions.width !== spec.widthPx ||
    layout.dimensions.height !== spec.heightPx
  ) {
    problems.push(
      `Dimensi ${layout.format} harus ${spec.widthPx}x${spec.heightPx} px (terbaca ${layout.dimensions.width}x${layout.dimensions.height}).`,
    );
  }
  if (layout.dpi !== 300) {
    problems.push("DPI layout wajib 300.");
  }
  if (!Array.isArray(layout.slots) || layout.slots.length < 1 || layout.slots.length > 6) {
    problems.push("Jumlah slot foto harus 1–6.");
    return problems;
  }
  if (!spec.compatibleSlotCounts.includes(layout.slots.length)) {
    problems.push(
      `Jumlah slot ${layout.slots.length} tidak kompatibel dengan format ${layout.format}.`,
    );
  }

  for (const slot of layout.slots) {
    if (
      slot.x < 0.02 ||
      slot.y < 0.02 ||
      slot.width <= 0.05 ||
      slot.height <= 0.05 ||
      slot.x + slot.width > 0.985 ||
      slot.y + slot.height > 0.985
    ) {
      problems.push(`Slot #${slot.index} melewati batas area aman kanvas.`);
    }
  }

  // Overlap check
  for (let i = 0; i < layout.slots.length; i++) {
    for (let j = i + 1; j < layout.slots.length; j++) {
      const a = layout.slots[i];
      const b = layout.slots[j];
      const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
      const overlapY = a.y < b.y + b.height && a.y + a.height > b.y;
      if (overlapX && overlapY) {
        problems.push(`Slot #${a.index} dan #${b.index} saling tumpang tindih.`);
      }
    }
  }

  return problems;
}
