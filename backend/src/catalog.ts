// Snapshot of InaBooth Phase 10 catalog rules. Keep canonical JSON and limits aligned.
import vocabulary from "./catalog-vocabulary.json";

export type Localized = { en: string; id: string };
export type Rights = {
  author: string;
  license: string;
  origin: string;
  created: string;
  licenseConfirmed: boolean;
};
export type Layer = Record<string, string | number>;
export type FrameInput = {
  id: string;
  name: Localized;
  category: string;
  premium: boolean;
  filmSafe: boolean;
  palette: Record<string, number>;
  layers: Layer[];
  label: Localized | null;
  rights: Rights;
};

const paletteKeys = ["paper", "ink", "accent", "accent2", "soft"] as const;
const bundledIds = new Set<string>(vocabulary.bundledIds);
export const remoteIdPattern = /^frame_\d{3}$/;

function luminance(argb: number) {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel((argb >>> 16) & 255) +
    0.7152 * channel((argb >>> 8) & 255) +
    0.0722 * channel(argb & 255)
  );
}

/** WCAG contrast ratio (mirrors `contrastRatio` in catalog_source.dart). */
export function contrastRatio(a: number, b: number) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const within = (value: unknown, max: number, min = 0) =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value > min &&
  value <= max;
const oneOf = (value: unknown, values: readonly string[]) =>
  typeof value === "string" && values.includes(value);
const integer = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) &&
  (value as number) >= min &&
  (value as number) <= max;
const text = (value: unknown, max: number) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.length <= max &&
  // No control characters or markup in user-visible strings.
  !/[\u0000-\u001f<>]/.test(value);

/** Normalizes one layer to the exact key order of the Dart `toJson`. */
function canonicalLayer(layer: Layer): Layer | null {
  if (typeof layer !== "object" || layer === null || Array.isArray(layer))
    return null;
  const { roles, paperPatterns, borderStyles, glyphs, bandPatterns, zones } =
    vocabulary;
  switch (layer.type) {
    case "paper":
      return oneOf(layer.pattern, paperPatterns) &&
        oneOf(layer.role, roles) &&
        within(layer.opacity, 0.8)
        ? {
            type: "paper",
            pattern: layer.pattern,
            role: layer.role,
            opacity: layer.opacity,
          }
        : null;
    case "border":
      return oneOf(layer.style, borderStyles) &&
        oneOf(layer.role, roles) &&
        within(layer.inset, 0.03) &&
        within(layer.width, 0.015)
        ? {
            type: "border",
            style: layer.style,
            role: layer.role,
            inset: layer.inset,
            width: layer.width,
          }
        : null;
    case "corner":
      return oneOf(layer.glyph, glyphs) &&
        oneOf(layer.role, roles) &&
        within(layer.size, 0.08)
        ? {
            type: "corner",
            glyph: layer.glyph,
            role: layer.role,
            size: layer.size,
          }
        : null;
    case "scatter":
      return oneOf(layer.glyph, glyphs) &&
        oneOf(layer.role, roles) &&
        oneOf(layer.zone, zones) &&
        integer(layer.count, 1, 30) &&
        within(layer.size, 0.07) &&
        integer(layer.seed, 0, 2 ** 31 - 1)
        ? {
            type: "scatter",
            glyph: layer.glyph,
            role: layer.role,
            zone: layer.zone,
            count: layer.count,
            size: layer.size,
            seed: layer.seed,
          }
        : null;
    case "band":
      return oneOf(layer.pattern, bandPatterns) &&
        oneOf(layer.zone, zones) &&
        oneOf(layer.role, roles) &&
        oneOf(layer.role2, roles) &&
        within(layer.thickness, 1)
        ? {
            type: "band",
            pattern: layer.pattern,
            zone: layer.zone,
            role: layer.role,
            role2: layer.role2,
            thickness: layer.thickness,
          }
        : null;
    default:
      return null;
  }
}

/** Composition signature (mirrors `FrameDesign.signature`). */
export function signatureOf(layers: Layer[]) {
  return layers
    .map((layer) => {
      switch (layer.type) {
        case "paper":
          return `paper:${layer.pattern}`;
        case "border":
          return `border:${layer.style}`;
        case "corner":
          return `corner:${layer.glyph}`;
        case "scatter":
          return `scatter:${layer.glyph}@${layer.zone}`;
        default:
          return `band:${layer.pattern}@${layer.zone}`;
      }
    })
    .sort()
    .join("|");
}

/**
 * Structural, localization, contrast and rights checks. Returns problems;
 * an empty list means the draft may be saved. The app repeats these checks
 * on download and drops anything that fails (fail closed).
 */
export function validateFrame(input: FrameInput): string[] {
  if (typeof input !== "object" || input === null) return ["frame required"];
  const problems: string[] = [];
  const number = Number(input.id?.slice(6));
  if (!remoteIdPattern.test(input.id ?? "") || bundledIds.has(input.id))
    problems.push("id must be frame_NNN and not a bundled design");
  else if (number < 61) problems.push("ids 001-060 are reserved");
  for (const name of [input.name?.en, input.name?.id])
    if (!text(name, 32))
      problems.push("name needs 1-32 characters per language");
  if (input.label !== null && input.label !== undefined) {
    for (const label of [input.label?.en, input.label?.id])
      if (!text(label, 24))
        problems.push("label needs 1-24 characters per language or none");
  }
  if (!oneOf(input.category, vocabulary.categories))
    problems.push("unknown category");
  if (typeof input.premium !== "boolean" || typeof input.filmSafe !== "boolean")
    problems.push("premium and filmSafe must be booleans");
  for (const key of paletteKeys) {
    const value = input.palette?.[key];
    if (!integer(value, 0xff000000, 0xffffffff))
      problems.push(`palette.${key} must be an opaque ARGB integer`);
  }
  if (
    problems.every((problem) => !problem.startsWith("palette")) &&
    contrastRatio(input.palette.ink, input.palette.paper) < 4.5
  ) {
    problems.push("ink/paper contrast below 4.5");
  }
  const layers = Array.isArray(input.layers) ? input.layers : [];
  if (layers.length < 1 || layers.length > 8)
    problems.push("1-8 layers required");
  if (layers.some((layer) => canonicalLayer(layer) === null))
    problems.push("a layer has an unknown type or an out-of-range value");
  else if (layers.every((layer) => layer.type === "paper"))
    problems.push("needs an ornament layer");
  const rights = input.rights;
  if (
    !rights ||
    !text(rights.author, 200) ||
    !text(rights.license, 400) ||
    !text(rights.origin, 400) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(rights.created ?? "")
  ) {
    problems.push("rights need author, license, origin and created date");
  }
  return problems;
}

/** Canonical definition string; its SHA-256 is the shipped checksum. */
export function canonicalDefinition(input: FrameInput, version: number) {
  const palette: Record<string, number> = {};
  for (const key of paletteKeys) palette[key] = input.palette[key];
  return JSON.stringify({
    id: input.id,
    version,
    category: input.category,
    premium: input.premium,
    filmSafe: input.filmSafe,
    palette,
    layers: input.layers.map((layer) => canonicalLayer(layer)),
    legacy: null,
    label: { en: input.label?.en ?? null, id: input.label?.id ?? null },
  });
}

const campaignId = /^[a-z0-9_]{3,40}$/;
const date = /^\d{4}-\d{2}-\d{2}$/;
export type CampaignInput = {
  title: Localized;
  body: Localized;
  frameIds: string[];
  start: string;
  end: string;
};

export function validateCampaign(id: string, input: CampaignInput) {
  const problems: string[] = [];
  if (!campaignId.test(id)) problems.push("bad campaign id");
  for (const value of [input.title?.en, input.title?.id])
    if (!text(value, 40)) problems.push("title needs 1-40 characters");
  for (const value of [input.body?.en, input.body?.id])
    if (!text(value, 120)) problems.push("body needs 1-120 characters");
  if (
    !Array.isArray(input.frameIds) ||
    input.frameIds.length < 1 ||
    input.frameIds.length > 8 ||
    input.frameIds.some((frame) => !remoteIdPattern.test(frame))
  ) {
    problems.push("1-8 frame ids required");
  }
  const start = Date.parse(`${input.start}T00:00:00Z`);
  const end = Date.parse(`${input.end}T00:00:00Z`);
  if (
    !date.test(input.start ?? "") ||
    !date.test(input.end ?? "") ||
    !(end >= start)
  )
    problems.push("start and end must be dates with end on or after start");
  else if (end - start > 120 * 86_400_000) problems.push("at most 120 days");
  return problems;
}

export function inputFromDefinition(row: {
  definition: string | null;
  name: unknown;
  rights: unknown;
}): FrameInput {
  const definition = JSON.parse(row.definition ?? "{}");
  return {
    id: definition.id,
    name: row.name as Localized,
    category: definition.category,
    premium: definition.premium,
    filmSafe: definition.filmSafe,
    palette: definition.palette,
    layers: definition.layers,
    label: definition.label?.en
      ? { en: definition.label.en, id: definition.label.id }
      : null,
    rights: row.rights as Rights,
  };
}
