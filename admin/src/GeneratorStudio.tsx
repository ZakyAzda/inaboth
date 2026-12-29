import { useContext, useState, type FormEvent } from "react";
import { call } from "./api";
import type { FrameInput } from "./Catalog";
import { LangContext } from "./i18n";
import { ErrorNote } from "./ui";

export type PrintFormat = "strip" | "4r";

export type SmartLayout = {
  schemaVersion: "1.0";
  format: PrintFormat;
  dpi: 300;
  dimensions: { width: number; height: number };
  slotCount: number;
  slots: Array<{
    index: number;
    x: number;
    y: number;
    width: number;
    height: number;
    aspectRatio: number;
    pixelRect: { x: number; y: number; width: number; height: number };
  }>;
};

export type GeneratedPackage = {
  requestId: string;
  idempotencyKey: string;
  provider: string;
  model: string;
  prompt: string;
  theme: {
    title: { id: string; en: string };
    body: { id: string; en: string };
    typography: {
      headingFont: string;
      bodyFont: string;
      license: string;
    };
    ornaments: string[];
    designNotes: string;
  };
  frame: Omit<FrameInput, "id" | "rights" | "premium" | "filmSafe"> & {
    suggestedPremium: boolean;
    suggestedFilmSafe: boolean;
  };
  layout: SmartLayout;
  usage: {
    status: string;
    estimatedCostUsd: number;
    latencyMs: number;
  };
};

type QualityReport = {
  passed: boolean;
  checks: {
    dimensions: { expected: string; actual: string; ok: boolean };
    dpi300: { pixelsPerMeterX: number; pixelsPerMeterY: number; ok: boolean };
    alphaChannel: { hasTransparentSlots: boolean; ok: boolean };
    fileSizeBytes: { value: number; ok: boolean };
    layoutValid: boolean;
  };
  problems: string[];
};

const QUICK_PROMPTS = [
  {
    label: "Wisuda Krem & Hijau",
    prompt: "Buat bingkai wisuda bernuansa krem dan hijau dengan ornamen daun",
  },
  {
    label: "Nusantara Batik",
    prompt: "Bingkai batik kawung nusantara nuansa emas dan cokelat hangat",
  },
  {
    label: "Korea Pastel",
    prompt: "Photostrip korea pastel pink lembut dengan ornamen pita dan kilau",
  },
  {
    label: "Retro 90s",
    prompt: "Bingkai retro film klasik 90an dengan ornamen bintang dan titik",
  },
  {
    label: "Minimalis",
    prompt: "Bingkai minimalis modern monokrom bersih dan rapi",
  },
];

const hexColor = (argb: number) =>
  `#${(argb & 0xffffff).toString(16).padStart(6, "0")}`;

export function GeneratorStudio({
  onUseDraft,
}: {
  onUseDraft: (frame: FrameInput, layout: SmartLayout) => void;
}) {
  const id = useContext(LangContext) === "id";
  const [prompt, setPrompt] = useState(QUICK_PROMPTS[0].prompt);
  const [format, setFormat] = useState<PrintFormat>("strip");
  const [slotCount, setSlotCount] = useState(3);
  const [variantSeed, setVariantSeed] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [generated, setGenerated] = useState<GeneratedPackage>();
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [quality, setQuality] = useState<QualityReport>();

  const runPreview = async (pkg: GeneratedPackage) => {
    const res = await call<{
      previewPngBase64: string;
      qualityReport: QualityReport;
    }>("POST", "/v1/admin/catalog/generator/preview", {
      palette: pkg.frame.palette,
      layers: pkg.frame.layers,
      layout: pkg.layout,
    });
    setPreviewUrl(`data:image/png;base64,${res.previewPngBase64}`);
    setQuality(res.qualityReport);
  };

  const generate = async (event: FormEvent, nextSeed = variantSeed) => {
    event.preventDefault();
    setError(undefined);
    setBusy(true);
    try {
      const pkg = await call<GeneratedPackage>(
        "POST",
        "/v1/admin/catalog/generator/generate",
        { prompt, format, slotCount, variantSeed: nextSeed },
      );
      setGenerated(pkg);
      await runPreview(pkg);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  const exportPng = async () => {
    if (!generated) return;
    setError(undefined);
    setBusy(true);
    try {
      const res = await call<{ pngBase64: string }>(
        "POST",
        "/v1/admin/catalog/generator/export",
        {
          palette: generated.frame.palette,
          layers: generated.frame.layers,
          layout: generated.layout,
        },
      );
      const link = document.createElement("a");
      link.href = `data:image/png;base64,${res.pngBase64}`;
      link.download = `inabooth-${generated.frame.category}-${generated.layout.format}-${generated.layout.slotCount}slot-300dpi.png`;
      link.click();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  const sendToEditor = () => {
    if (!generated) return;
    const nextNum = 910 + (variantSeed % 80);
    onUseDraft(
      {
        id: `frame_${nextNum}`,
        name: generated.frame.name,
        category: generated.frame.category,
        premium: generated.frame.suggestedPremium,
        filmSafe: generated.frame.suggestedFilmSafe,
        palette: generated.frame.palette,
        layers: generated.frame.layers,
        label: generated.frame.label,
        rights: {
          author: "InaBooth AI Studio",
          license: "Original work for Inatechno (proprietary).",
          origin: `Prompt (${generated.model}): ${generated.prompt.slice(0, 120)}`,
          created: new Date().toISOString().slice(0, 10),
          licenseConfirmed: true,
        },
      },
      generated.layout,
    );
  };

  return (
    <section className="card">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: "0.75rem" }}>
        <h3 style={{ margin: 0 }}>AI Creative Studio</h3>
        <span className="badge">Generate → Preview → Export</span>
      </div>

      <div className="studio-grid">
        <form onSubmit={(e) => void generate(e)}>
          <label>
            {id ? "Prompt desain" : "Design prompt"}
            <textarea
              rows={3}
              required
              value={prompt}
              disabled={busy}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </label>

          <div className="chips">
            {QUICK_PROMPTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="chip"
                disabled={busy}
                onClick={() => setPrompt(preset.prompt)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="row">
            <label style={{ flex: 1 }}>
              {id ? "Format cetak" : "Print format"}
              <select
                value={format}
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.value as PrintFormat;
                  setFormat(f);
                  if (f === "strip" && slotCount > 4) setSlotCount(4);
                }}
              >
                <option value="strip">Photo Strip 2×6 in (600×1800 px)</option>
                <option value="4r">Photo 4R 4×6 in (1200×1800 px)</option>
              </select>
            </label>
            <label style={{ minWidth: "8rem" }}>
              {id ? "Jumlah foto" : "Photo slots"}
              <select
                value={slotCount}
                disabled={busy}
                onChange={(e) => setSlotCount(Number(e.target.value))}
              >
                {(format === "strip" ? [1, 2, 3, 4] : [1, 2, 3, 4, 5, 6]).map(
                  (n) => (
                    <option key={n} value={n}>
                      {n} {id ? "foto" : "photos"}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>

          <ErrorNote error={error} />

          <div className="row" style={{ marginTop: "0.75rem" }}>
            <button type="submit" className="primary" disabled={busy}>
              {busy
                ? id
                  ? "Menghasilkan…"
                  : "Generating…"
                : "Generate & Preview"}
            </button>
            {generated && (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => {
                  const next = variantSeed + 1;
                  setVariantSeed(next);
                  void generate(e, next);
                }}
              >
                {id ? "Regenerasi Varian" : "Regenerate Variant"}
              </button>
            )}
          </div>

          {generated && (
            <div style={{ marginTop: "1rem", paddingTop: "0.9rem", borderTop: "1px solid var(--line)" }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <strong>{generated.theme.title[id ? "id" : "en"]}</strong>
                <span className="badge">{generated.frame.category}</span>
              </div>
              <p className="muted" style={{ margin: "0.35rem 0" }}>
                {generated.layout.dimensions.width}×{generated.layout.dimensions.height}px @ 300 DPI ·{" "}
                {generated.provider} (${generated.usage.estimatedCostUsd.toFixed(6)})
              </p>
              <p className="muted" style={{ margin: "0.25rem 0" }}>
                Font: {generated.theme.typography.headingFont} /{" "}
                {generated.theme.typography.bodyFont} ({generated.theme.typography.license})
              </p>
              <div className="swatches" title="Palet Warna">
                {Object.entries(generated.frame.palette).map(([k, val]) => (
                  <span
                    key={k}
                    className="swatch"
                    style={{ background: hexColor(val) }}
                    title={`${k}: ${hexColor(val)}`}
                  />
                ))}
              </div>
              <div className="row" style={{ marginTop: "0.75rem" }}>
                <button type="button" disabled={busy} onClick={() => void exportPng()}>
                  {id ? "Ekspor PNG 300 DPI" : "Export 300 DPI PNG"}
                </button>
                <button type="button" className="primary" disabled={busy} onClick={sendToEditor}>
                  {id ? "Edit & Simpan Draf" : "Edit & Save Draft"}
                </button>
              </div>
            </div>
          )}
        </form>

        <div className="preview-stage">
          {previewUrl ? (
            <>
              <img src={previewUrl} alt="Preview frame" />
              {quality && (
                <p role="status" style={{ marginTop: "0.85rem", marginBottom: 0 }}>
                  {quality.passed ? (
                    <span className="badge ok">
                      LOLOS · {quality.checks.dimensions.actual} · 300 DPI · Alpha OK
                    </span>
                  ) : (
                    <span className="error">
                      Validasi Gagal: {quality.problems.join("; ")}
                    </span>
                  )}
                </p>
              )}
            </>
          ) : (
            <p className="muted">
              {id
                ? "Klik \"Generate & Preview\" untuk melihat hasil frame 300 DPI di sini."
                : "Click \"Generate & Preview\" to render the 300 DPI frame here."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
