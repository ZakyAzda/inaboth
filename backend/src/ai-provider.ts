/**
 * C1 · AI Theme Generator
 * C2 · AI Frame Generator
 * C4 · AI Background & Decoration Generator
 * C10 · Security & Cost Management
 */
import { createHash } from "node:crypto";
import { contrastRatio, validateFrame, type FrameInput, type Layer } from "./catalog";
import vocabulary from "./catalog-vocabulary.json";
import {
  generateSmartLayout,
  PRINT_FORMATS,
  type PrintFormat,
  type SmartLayout,
} from "./smart-layout";

export type TypographySpec = {
  headingFont: string;
  bodyFont: string;
  license: string;
  licenseUrl: string;
  commercialAllowed: true;
};

export type DecorationAsset = {
  id: string;
  kind: "pattern" | "border" | "corner" | "scatter" | "band";
  name: string;
  origin: string;
  license: string;
  commercialAllowed: true;
};

export type GeneratedPackage = {
  schemaVersion: "1.0";
  requestId: string;
  idempotencyKey: string;
  provider: "gemini" | "inabooth-semantic-local";
  model: string;
  prompt: string;
  theme: {
    title: { id: string; en: string };
    body: { id: string; en: string };
    typography: TypographySpec;
    ornaments: string[];
    designNotes: string;
  };
  frame: Omit<FrameInput, "id" | "rights" | "premium" | "filmSafe"> & {
    suggestedPremium: boolean;
    suggestedFilmSafe: boolean;
  };
  layout: SmartLayout;
  decorations: DecorationAsset[];
  usage: UsageRecord;
};

export type UsageRecord = {
  requestId: string;
  actor: string;
  provider: string;
  model: string;
  status: "SUCCESS" | "FAILED" | "AMBIGUOUS_TIMEOUT" | "CACHED_IDEMPOTENT";
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  timestamp: string;
  errorCode?: string;
};

export type GenerateRequest = {
  prompt: string;
  format?: PrintFormat;
  slotCount?: number;
  category?: string;
  variantSeed?: number;
  idempotencyKey?: string;
  actor?: string;
};

export class ProviderGuardError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly problems: string[] = [],
  ) {
    super(code);
  }
}

const COMMERCIAL_FONTS: Record<string, TypographySpec> = {
  graduation: {
    headingFont: "Playfair Display",
    bodyFont: "Plus Jakarta Sans",
    license: "SIL Open Font License 1.1",
    licenseUrl: "https://scripts.sil.org/OFL",
    commercialAllowed: true,
  },
  minimalist: {
    headingFont: "Space Grotesk",
    bodyFont: "Inter",
    license: "SIL Open Font License 1.1",
    licenseUrl: "https://scripts.sil.org/OFL",
    commercialAllowed: true,
  },
  korean: {
    headingFont: "Gowun Batang",
    bodyFont: "Nunito",
    license: "SIL Open Font License 1.1",
    licenseUrl: "https://scripts.sil.org/OFL",
    commercialAllowed: true,
  },
  retro: {
    headingFont: "Fraunces",
    bodyFont: "DM Sans",
    license: "SIL Open Font License 1.1",
    licenseUrl: "https://scripts.sil.org/OFL",
    commercialAllowed: true,
  },
  nusantara: {
    headingFont: "Lora",
    bodyFont: "Plus Jakarta Sans",
    license: "SIL Open Font License 1.1",
    licenseUrl: "https://scripts.sil.org/OFL",
    commercialAllowed: true,
  },
  default: {
    headingFont: "Plus Jakarta Sans",
    bodyFont: "Inter",
    license: "SIL Open Font License 1.1",
    licenseUrl: "https://scripts.sil.org/OFL",
    commercialAllowed: true,
  },
};

const PALETTE_PRESETS: Record<
  string,
  { paper: number; ink: number; accent: number; accent2: number; soft: number }
> = {
  cream_green: {
    paper: 0xfff8f1e4,
    ink: 0xff1e3528,
    accent: 0xff3d7a55,
    accent2: 0xffc69c46,
    soft: 0xffe4eadb,
  },
  sunset_garden: {
    paper: 0xfffff4e6,
    ink: 0xff2b1f2a,
    accent: 0xffd96b43,
    accent2: 0xff3a7d5c,
    soft: 0xfff4dfd0,
  },
  pastel_korean: {
    paper: 0xfffff8fb,
    ink: 0xff2e2640,
    accent: 0xffe88db4,
    accent2: 0xff8ab6e8,
    soft: 0xfff4e6f0,
  },
  retro_film: {
    paper: 0xfff5ebd6,
    ink: 0xff231d19,
    accent: 0xffc94f35,
    accent2: 0xff36688d,
    soft: 0xffe6d7ba,
  },
  nusantara_gold: {
    paper: 0xfffbf4e4,
    ink: 0xff2b1d12,
    accent: 0xff9e3b24,
    accent2: 0xffc28b2c,
    soft: 0xffeedec4,
  },
  midnight_sparkle: {
    paper: 0xff181c2e,
    ink: 0xfff7f4ea,
    accent: 0xfff2c14e,
    accent2: 0xff70c1b3,
    soft: 0xff262c47,
  },
  minimal_mono: {
    paper: 0xfffafaf8,
    ink: 0xff18181b,
    accent: 0xff52525b,
    accent2: 0xffa1a1aa,
    soft: 0xffecece8,
  },
};

const BLOCKED_TERMS = [
  "nsfw",
  "nude",
  "porn",
  "violence",
  "gore",
  "hate",
  "weapon",
  "drugs",
];

const bundledSignatures: Record<string, string> = vocabulary.bundledSignatures;

export class CostAndSecurityManager {
  private readonly idempotencyCache = new Map<string, GeneratedPackage>();
  private readonly actorWindow = new Map<string, number[]>();
  private readonly usageLedger: UsageRecord[] = [];
  private totalSpentUsd = 0;

  constructor(
    readonly config = {
      maxRequestsPerMinute: Number(process.env.AI_RATE_LIMIT_PER_MIN ?? 20),
      budgetCapUsd: Number(process.env.AI_BUDGET_CAP_USD ?? 10.0),
      timeoutMs: Number(process.env.AI_PROVIDER_TIMEOUT_MS ?? 15000),
    },
  ) {}

  checkModeration(prompt: string): void {
    const clean = prompt.trim();
    if (clean.length < 4 || clean.length > 500) {
      throw new ProviderGuardError(422, "INVALID_PROMPT", [
        "Prompt harus berisi 4–500 karakter.",
      ]);
    }
    if (/[<>]/.test(clean)) {
      throw new ProviderGuardError(422, "INVALID_PROMPT", [
        "Prompt tidak boleh mengandung karakter markup < atau >.",
      ]);
    }
    const lower = clean.toLowerCase();
    for (const term of BLOCKED_TERMS) {
      if (new RegExp(`\\b${term}\\b`, "i").test(lower)) {
        throw new ProviderGuardError(422, "MODERATION_REJECTED", [
          "Prompt ditolak oleh filter moderasi keamanan konten.",
        ]);
      }
    }
  }

  checkRateAndBudget(actor: string): void {
    const now = Date.now();
    const recent = (this.actorWindow.get(actor) ?? []).filter(
      (ts) => now - ts < 60_000,
    );
    if (recent.length >= this.config.maxRequestsPerMinute) {
      throw new ProviderGuardError(429, "RATE_LIMITED", [
        `Batas request (${this.config.maxRequestsPerMinute}/menit) tercapai untuk ${actor}.`,
      ]);
    }
    recent.push(now);
    this.actorWindow.set(actor, recent);

    if (this.totalSpentUsd >= this.config.budgetCapUsd) {
      throw new ProviderGuardError(402, "BUDGET_EXCEEDED", [
        `Batas anggaran AI ($${this.config.budgetCapUsd.toFixed(2)}) telah tercapai.`,
      ]);
    }
  }

  getCached(key: string): GeneratedPackage | undefined {
    return this.idempotencyCache.get(key);
  }

  recordSuccess(pkg: GeneratedPackage): void {
    this.totalSpentUsd = Math.round((this.totalSpentUsd + pkg.usage.estimatedCostUsd) * 1e6) / 1e6;
    this.usageLedger.push(pkg.usage);
    this.idempotencyCache.set(pkg.idempotencyKey, pkg);
  }

  recordFailure(record: UsageRecord): void {
    this.usageLedger.push(record);
  }

  getUsageSummary() {
    return {
      budgetCapUsd: this.config.budgetCapUsd,
      totalSpentUsd: this.totalSpentUsd,
      remainingBudgetUsd: Math.max(
        0,
        Math.round((this.config.budgetCapUsd - this.totalSpentUsd) * 1e6) / 1e6,
      ),
      rateLimitPerMinute: this.config.maxRequestsPerMinute,
      totalRequests: this.usageLedger.length,
      recentRecords: this.usageLedger.slice(-50).reverse(),
    };
  }
}

export const defaultCostManager = new CostAndSecurityManager();

function inferCategory(prompt: string, explicit?: string): string {
  if (explicit && vocabulary.categories.includes(explicit)) {
    return explicit;
  }
  const lower = prompt.toLowerCase();
  if (/wisuda|graduat|toga|kelulusan/.test(lower)) return "graduation";
  if (/batik|nusantara|kawung|songket|indonesia|kebaya|wayang/.test(lower))
    return "nusantara";
  if (/ulang tahun|birthday|kue|balon|party/.test(lower)) return "birthday";
  if (/retro|vintage|90s|film|klasik|classic/.test(lower)) return "retro";
  if (/korea|korean|kpop|pastel|soft|aesthetic/.test(lower)) return "korean";
  if (/couple|pasangan|love|romantis|valentine|hati/.test(lower))
    return "couple";
  if (/cute|lucu|kawaii|gemas|chibi/.test(lower)) return "cute";
  if (/minimal|clean|polos|monokrom|modern/.test(lower)) return "minimalist";
  return "seasonal";
}

function inferPalette(prompt: string, category: string) {
  const lower = prompt.toLowerCase();
  if (/krem|cream|hijau|green|daun|wisuda/.test(lower)) {
    return PALETTE_PRESETS.cream_green;
  }
  if (/emas|gold|batik|nusantara|coklat/.test(lower)) {
    return PALETTE_PRESETS.nusantara_gold;
  }
  if (/gelap|dark|malam|night|neon|bintang/.test(lower)) {
    return PALETTE_PRESETS.midnight_sparkle;
  }
  if (/retro|vintage|film|cokelat/.test(lower)) {
    return PALETTE_PRESETS.retro_film;
  }
  if (/pastel|pink|korea|cute/.test(lower)) {
    return PALETTE_PRESETS.pastel_korean;
  }
  if (/minimal|monokrom|hitam|putih/.test(lower)) {
    return PALETTE_PRESETS.minimal_mono;
  }
  if (category === "graduation") return PALETTE_PRESETS.cream_green;
  if (category === "nusantara") return PALETTE_PRESETS.nusantara_gold;
  if (category === "retro") return PALETTE_PRESETS.retro_film;
  if (category === "korean" || category === "cute")
    return PALETTE_PRESETS.pastel_korean;
  if (category === "minimalist") return PALETTE_PRESETS.minimal_mono;
  return PALETTE_PRESETS.sunset_garden;
}

function inferGlyphs(prompt: string, category: string): [string, string] {
  const lower = prompt.toLowerCase();
  const matched: string[] = [];
  if (/daun|leaf|botani/.test(lower)) matched.push("leaf");
  if (/bunga|flower|floral|taman/.test(lower)) matched.push("flower");
  if (/bintang|star|kilau/.test(lower)) matched.push("star");
  if (/hati|heart|cinta|love/.test(lower)) matched.push("heart");
  if (/wisuda|toga|cap/.test(lower)) matched.push("cap");
  if (/balon|balloon|ulang tahun/.test(lower)) matched.push("balloon");
  if (/pita|ribbon|bow/.test(lower)) matched.push("ribbon");
  if (/sparkle|berkilau/.test(lower)) matched.push("sparkle");
  if (/ketupat|lebaran/.test(lower)) matched.push("ketupat");
  if (/awan|cloud/.test(lower)) matched.push("cloud");

  const defaults: Record<string, [string, string]> = {
    graduation: ["cap", "leaf"],
    birthday: ["balloon", "confetti"],
    couple: ["heart", "sparkle"],
    nusantara: ["flower", "diamond"],
    korean: ["ribbon", "sparkle"],
    retro: ["star", "dot"],
    cute: ["smile", "heart"],
    minimalist: ["dot", "bracket"],
    seasonal: ["flower", "leaf"],
  };
  const fallback = defaults[category] ?? ["flower", "sparkle"];
  return [matched[0] ?? fallback[0], matched[1] ?? fallback[1]];
}

function buildTitleFromPrompt(prompt: string, category: string): {
  id: string;
  en: string;
} {
  const catNames: Record<string, { id: string; en: string }> = {
    graduation: { id: "Wisuda Elegan", en: "Elegant Graduation" },
    nusantara: { id: "Pesona Nusantara", en: "Nusantara Heritage" },
    birthday: { id: "Pesta Meriah", en: "Festive Birthday" },
    retro: { id: "Kilas Retro", en: "Retro Flashback" },
    korean: { id: "Pastel Seoul", en: "Seoul Pastel" },
    couple: { id: "Momen Berdua", en: "Together Moments" },
    cute: { id: "Ceria Manis", en: "Sweet Cheer" },
    minimalist: { id: "Garis Minimalis", en: "Minimalist Lines" },
    seasonal: { id: "Musim Hangat", en: "Warm Season" },
  };
  const base = catNames[category] ?? catNames.seasonal;
  const words = prompt
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 3);
  const shortTag = words.length
    ? words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(" ")
    : base.id;
  return {
    id: `${base.id}`.slice(0, 32),
    en: `${base.en} (${shortTag})`.slice(0, 32),
  };
}

function buildCandidateLayers(
  category: string,
  glyphs: [string, string],
  seed: number,
): Layer[] {
  const paperMap: Record<string, string> = {
    graduation: "linen",
    nusantara: "kawung",
    retro: "halftone",
    korean: "dots",
    minimalist: "plain",
    birthday: "stripes",
    couple: "gingham",
    cute: "checker",
    seasonal: "linen",
  };
  const borderMap: Record<string, string> = {
    graduation: "double",
    nusantara: "scallop",
    retro: "thick",
    korean: "rounded",
    minimalist: "rule",
    birthday: "zigzag",
    couple: "stitch",
    cute: "dotted",
    seasonal: "scallop",
  };
  const bandMap: Record<string, string> = {
    graduation: "tassels",
    nusantara: "diamonds",
    retro: "sprockets",
    korean: "clouds",
    minimalist: "stripes",
    birthday: "bunting",
    couple: "scallops",
    cute: "dots",
    seasonal: "lights",
  };

  return [
    {
      type: "paper",
      pattern: paperMap[category] ?? "linen",
      role: "soft",
      opacity: 0.35,
    },
    {
      type: "border",
      style: borderMap[category] ?? "rule",
      role: "ink",
      inset: 0.018,
      width: 0.005,
    },
    {
      type: "band",
      pattern: bandMap[category] ?? "stripes",
      zone: "top",
      role: "accent",
      role2: "accent2",
      thickness: 0.14,
    },
    {
      type: "corner",
      glyph: glyphs[0],
      role: "accent",
      size: 0.05,
    },
    {
      type: "scatter",
      glyph: glyphs[1],
      role: "accent2",
      zone: "margins",
      count: 10 + (seed % 7),
      size: 0.036,
      seed: 100 + (seed % 9000),
    },
  ];
}

async function tryGeminiGeneration(
  prompt: string,
  category: string,
  format: PrintFormat,
  slotCount: number,
  timeoutMs: number,
): Promise<{
  title?: { id: string; en: string };
  body?: { id: string; en: string };
  designNotes?: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
} | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || process.env.AI_PROVIDER === "local") {
    return null;
  }
  const model = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You are InaBooth AI Creative Studio designer. Return ONLY compact JSON with keys: title ({id, en}), body ({id, en}), designNotes (string). Prompt: "${prompt}". Category: ${category}, Format: ${format}, Slots: ${slotCount}. Keep title <= 48 chars and body <= 140 chars.`,
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
          },
        }),
      },
    );
    if (!response.ok) {
      throw new ProviderGuardError(502, "PROVIDER_ERROR", [
        `Gemini API mengembalikan status ${response.status}.`,
      ]);
    }
    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const parsed = JSON.parse(rawText);
    return {
      title: parsed.title,
      body: parsed.body,
      designNotes: parsed.designNotes,
      inputTokens: data.usageMetadata?.promptTokenCount ?? 180,
      outputTokens: data.usageMetadata?.candidatesTokenCount ?? 120,
      model,
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new ProviderGuardError(504, "PROVIDER_TIMEOUT", [
        "Permintaan ke provider AI melebihi batas waktu; rekonsiliasi status sebelum retry.",
      ]);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateDesignFromPrompt(
  req: GenerateRequest,
  manager: CostAndSecurityManager = defaultCostManager,
): Promise<GeneratedPackage> {
  const startedAt = Date.now();
  const actor = req.actor ?? "catalog_editor";
  const format: PrintFormat = req.format ?? "strip";
  const slotCount = req.slotCount ?? (format === "strip" ? 3 : 4);
  if (!PRINT_FORMATS[format]) {
    throw new ProviderGuardError(422, "INVALID_FORMAT", [
      "Format cetak harus 'strip' atau '4r'.",
    ]);
  }

  manager.checkModeration(req.prompt ?? "");
  manager.checkRateAndBudget(actor);

  const idempotencyKey =
    req.idempotencyKey?.trim() ||
    createHash("sha256")
      .update(
        JSON.stringify({
          prompt: req.prompt.trim(),
          format,
          slotCount,
          category: req.category ?? "",
          variantSeed: req.variantSeed ?? 1,
        }),
      )
      .digest("hex")
      .slice(0, 24);

  const cached = manager.getCached(idempotencyKey);
  if (cached) {
    return {
      ...cached,
      usage: {
        ...cached.usage,
        status: "CACHED_IDEMPOTENT",
        estimatedCostUsd: 0,
        latencyMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      },
    };
  }

  const requestId = `gen_${createHash("sha256")
    .update(`${idempotencyKey}:${Date.now()}`)
    .digest("hex")
    .slice(0, 12)}`;

  const category = inferCategory(req.prompt, req.category);
  const palette = inferPalette(req.prompt, category);
  // Ensure paper/ink WCAG contrast >= 4.5
  if (contrastRatio(palette.paper, palette.ink) < 4.5) {
    throw new ProviderGuardError(422, "LOW_CONTRAST", [
      "Kontras palet paper dan ink tidak memenuhi standar aksesibilitas.",
    ]);
  }

  const seed = req.variantSeed ?? 1;
  const glyphs = inferGlyphs(req.prompt, category);
  const layout = generateSmartLayout(format, slotCount);
  const layers = buildCandidateLayers(category, glyphs, seed);

  // Guarantee composition is distinct from bundled signatures
  const sig = layers.map((l) => l.type).join("|");
  if (bundledSignatures[sig]) {
    layers.push({
      type: "corner",
      glyph: glyphs[1],
      role: "accent2",
      size: 0.04,
    });
  }

  let title = buildTitleFromPrompt(req.prompt, category);
  let body = {
    id: `Tema ${category} berornamen ${glyphs[0]} & ${glyphs[1]} untuk format ${format.toUpperCase()} (${slotCount} foto).`,
    en: `${category} theme with ${glyphs[0]} & ${glyphs[1]} ornaments for ${format.toUpperCase()} (${slotCount} photos).`,
  };
  let designNotes = `Komposisi ${format.toUpperCase()} ${slotCount} slot dengan palet harmonis dan area aman caption/footer.`;
  let provider: "gemini" | "inabooth-semantic-local" = "inabooth-semantic-local";
  let model = "inabooth-semantic-v1";
  let inputTokens = Math.ceil(req.prompt.length / 4) + 60;
  let outputTokens = 140;

  try {
    const geminiResult = await tryGeminiGeneration(
      req.prompt,
      category,
      format,
      slotCount,
      manager.config.timeoutMs,
    );
    if (geminiResult) {
      provider = "gemini";
      model = geminiResult.model;
      inputTokens = geminiResult.inputTokens;
      outputTokens = geminiResult.outputTokens;
      if (geminiResult.title?.id && geminiResult.title?.en) {
        title = geminiResult.title;
      }
      if (geminiResult.body?.id && geminiResult.body?.en) {
        body = geminiResult.body;
      }
      if (geminiResult.designNotes) {
        designNotes = geminiResult.designNotes;
      }
    }
  } catch (err) {
    manager.recordFailure({
      requestId,
      actor,
      provider: "gemini",
      model: process.env.GEMINI_MODEL ?? "gemini-2.0-flash",
      status:
        err instanceof ProviderGuardError && err.code === "PROVIDER_TIMEOUT"
          ? "AMBIGUOUS_TIMEOUT"
          : "FAILED",
      inputTokens,
      outputTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
      errorCode: err instanceof ProviderGuardError ? err.code : "PROVIDER_ERROR",
    });
    throw err;
  }

  const label = {
    id: title.id.slice(0, 24),
    en: title.en.slice(0, 24),
  };

  // Validate generated frame candidate against InaBooth catalog rules
  const testFrame: FrameInput = {
    id: "frame_999",
    name: title,
    category,
    premium: false,
    filmSafe: false,
    palette,
    layers,
    label,
    rights: {
      author: "InaBooth AI Studio",
      license: "Original work for Inatechno (proprietary).",
      origin: `Generated by ${model}`,
      created: new Date().toISOString().slice(0, 10),
      licenseConfirmed: true,
    },
  };
  const problems = validateFrame(testFrame);
  if (problems.length) {
    throw new ProviderGuardError(422, "INVALID_GENERATED_FRAME", problems);
  }

  const estimatedCostUsd =
    provider === "gemini"
      ? Math.round((inputTokens * 0.0000001 + outputTokens * 0.0000004) * 1e6) /
        1e6
      : 0;

  const typography = COMMERCIAL_FONTS[category] ?? COMMERCIAL_FONTS.default;
  const decorations: DecorationAsset[] = layers.map((layer, i) => ({
    id: `dec_${i + 1}_${String(layer.type)}`,
    kind: layer.type as DecorationAsset["kind"],
    name: `${String(layer.type)}: ${String(layer.pattern ?? layer.style ?? layer.glyph ?? "custom")}`,
    origin: "InaBooth Procedural Vector/Raster Generator",
    license: "Original work for Inatechno (proprietary)",
    commercialAllowed: true,
  }));

  const pkg: GeneratedPackage = {
    schemaVersion: "1.0",
    requestId,
    idempotencyKey,
    provider,
    model,
    prompt: req.prompt.trim(),
    theme: {
      title,
      body,
      typography,
      ornaments: glyphs,
      designNotes,
    },
    frame: {
      name: title,
      category,
      palette,
      layers,
      label,
      suggestedPremium: category === "graduation" || category === "nusantara",
      suggestedFilmSafe: category === "retro",
    },
    layout,
    decorations,
    usage: {
      requestId,
      actor,
      provider,
      model,
      status: "SUCCESS",
      inputTokens,
      outputTokens,
      estimatedCostUsd,
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    },
  };

  manager.recordSuccess(pkg);
  return pkg;
}
