/**
 * Generates 20 original frames across 7 theme categories using the InaBooth AI Studio
 * modules (C1-C5, C9, C10), validates 300 DPI transparent PNGs, and writes artifacts
 * to output/collection/.
 */
const fs = require("node:fs");
const path = require("node:path");
const {
  CostAndSecurityManager,
  generateDesignFromPrompt,
} = require("../dist/ai-provider.js");
const { composeFramePng } = require("../dist/composition-engine.js");
const { validateComposedFrame } = require("../dist/quality-validator.js");
const { draftEntry } = require("../dist/generator-draft.js");

const SPECS = [
  // 1. Graduation (3 frames)
  { id: "frame_101", category: "graduation", format: "strip", slotCount: 3, seed: 11, prompt: "Buat bingkai wisuda bernuansa krem dan hijau dengan ornamen daun" },
  { id: "frame_102", category: "graduation", format: "4r", slotCount: 4, seed: 12, prompt: "Bingkai kelulusan toga emas dan hijau tua elegan untuk 4R" },
  { id: "frame_103", category: "graduation", format: "4r", slotCount: 1, seed: 13, prompt: "Potret tunggal wisuda klasik krem dengan bintang dan daun" },

  // 2. Nusantara (3 frames)
  { id: "frame_104", category: "nusantara", format: "strip", slotCount: 4, seed: 21, prompt: "Bingkai batik kawung nusantara nuansa emas dan cokelat hangat" },
  { id: "frame_105", category: "nusantara", format: "4r", slotCount: 6, seed: 22, prompt: "Kolase keluarga nusantara motif tradisional emas merah marun" },
  { id: "frame_106", category: "nusantara", format: "4r", slotCount: 2, seed: 23, prompt: "Bingkai kebaya nusantara elegan dengan ornamen bunga dan berlian" },

  // 3. Korean (3 frames)
  { id: "frame_107", category: "korean", format: "strip", slotCount: 3, seed: 31, prompt: "Photostrip korea pastel pink lembut dengan ornamen pita dan kilau" },
  { id: "frame_108", category: "korean", format: "4r", slotCount: 4, seed: 32, prompt: "Bingkai aesthetic seoul pastel biru muda dan awan manis" },
  { id: "frame_109", category: "korean", format: "strip", slotCount: 2, seed: 33, prompt: "Strip foto korea minimalis soft pink dengan bunga kecil" },

  // 4. Retro (3 frames)
  { id: "frame_110", category: "retro", format: "strip", slotCount: 4, seed: 41, prompt: "Bingkai retro film klasik 90an dengan ornamen bintang dan titik" },
  { id: "frame_111", category: "retro", format: "4r", slotCount: 5, seed: 42, prompt: "Mozaik vintage 90s warna hangat krem cokelat dan garis tebal" },
  { id: "frame_112", category: "retro", format: "4r", slotCount: 3, seed: 43, prompt: "Bingkai klasik kamera film retro biru dan merah bata" },

  // 5. Birthday (3 frames)
  { id: "frame_113", category: "birthday", format: "strip", slotCount: 3, seed: 51, prompt: "Bingkai ulang tahun meriah dengan balon dan confetti warna hangat" },
  { id: "frame_114", category: "birthday", format: "4r", slotCount: 4, seed: 52, prompt: "Pesta ulang tahun ceria penuh bintang dan balon warna pastel" },
  { id: "frame_115", category: "birthday", format: "strip", slotCount: 1, seed: 53, prompt: "Bingkai kue ulang tahun tunggal dengan lilin dan kilau" },

  // 6. Couple (3 frames)
  { id: "frame_116", category: "couple", format: "strip", slotCount: 2, seed: 61, prompt: "Bingkai couple romantis nuansa lembut dengan ornamen hati" },
  { id: "frame_117", category: "couple", format: "4r", slotCount: 4, seed: 62, prompt: "Momen pasangan valentine manis penuh hati dan pita" },
  { id: "frame_118", category: "couple", format: "4r", slotCount: 2, seed: 63, prompt: "Bingkai dua foto berdua nuansa taman senja dan bunga" },

  // 7. Minimalist (2 frames)
  { id: "frame_119", category: "minimalist", format: "strip", slotCount: 3, seed: 71, prompt: "Bingkai minimalis modern monokrom bersih dan rapi" },
  { id: "frame_120", category: "minimalist", format: "4r", slotCount: 6, seed: 72, prompt: "Grid 6 foto minimalis putih bersih dengan aksen abu modern" },
];

async function main() {
  const outDir = path.resolve(__dirname, "..", "output", "collection");
  fs.mkdirSync(outDir, { recursive: true });

  const manager = new CostAndSecurityManager({
    maxRequestsPerMinute: 100,
    budgetCapUsd: 10,
    timeoutMs: 15000,
  });

  const inventory = [];
  for (const spec of SPECS) {
    const pkg = await generateDesignFromPrompt(
      {
        prompt: spec.prompt,
        format: spec.format,
        slotCount: spec.slotCount,
        category: spec.category,
        variantSeed: spec.seed,
        idempotencyKey: `batch-${spec.id}`,
        actor: "batch_generator",
      },
      manager,
    );

    const frame = {
      id: spec.id,
      name: pkg.frame.name,
      category: pkg.frame.category,
      premium: pkg.frame.suggestedPremium,
      filmSafe: pkg.frame.suggestedFilmSafe,
      palette: pkg.frame.palette,
      layers: pkg.frame.layers,
      label: pkg.frame.label,
      rights: {
        author: "InaBooth AI Studio",
        license: "Original work for Inatechno (proprietary).",
        origin: `Generated via ${pkg.model}`,
        created: "2026-12-28",
        licenseConfirmed: true,
      },
    };

    const composed = composeFramePng({
      palette: frame.palette,
      layers: frame.layers,
      layout: pkg.layout,
      withSamplePhotos: false,
    });
    const preview = composeFramePng({
      palette: frame.palette,
      layers: frame.layers,
      layout: pkg.layout,
      withSamplePhotos: true,
    });

    const report = validateComposedFrame({
      pngBuffer: composed.pngBuffer,
      layout: pkg.layout,
      frame,
    });
    if (!report.passed) {
      throw new Error(`Validasi gagal untuk ${spec.id}: ${report.problems.join("; ")}`);
    }

    const entry = draftEntry(frame, 1);
    const baseName = `${spec.id}_${spec.category}_${spec.format}_${spec.slotCount}slot`;
    fs.writeFileSync(path.join(outDir, `${baseName}.png`), composed.pngBuffer);
    fs.writeFileSync(path.join(outDir, `${baseName}.thumb.png`), composed.thumbnailBuffer);
    fs.writeFileSync(path.join(outDir, `${baseName}.preview.png`), preview.pngBuffer);
    fs.writeFileSync(
      path.join(outDir, `${baseName}.json`),
      JSON.stringify({ frame, layout: pkg.layout, entry, qualityReport: report }, null, 2),
    );

    inventory.push({
      id: spec.id,
      version: 1,
      nameId: frame.name.id,
      category: frame.category,
      format: `${spec.format.toUpperCase()} (${pkg.layout.dimensions.width}x${pkg.layout.dimensions.height})`,
      slots: spec.slotCount,
      sha256: entry.sha256.slice(0, 12),
      pngBytes: composed.pngBuffer.length,
      passed: report.passed,
    });
  }

  fs.writeFileSync(
    path.join(outDir, "inventory.json"),
    JSON.stringify({ total: inventory.length, items: inventory }, null, 2),
  );
  console.log(`Berhasil menghasilkan ${inventory.length} frame original di ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
