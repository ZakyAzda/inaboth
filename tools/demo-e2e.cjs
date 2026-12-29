/**
 * Script Demo End-to-End (Dari Awal sampai Akhir) — InaBooth AI Creative Studio
 * Jalankan: node tools/demo-e2e.cjs
 */
const { createWorkshopServer } = require("../backend/dev/server.cjs");

const ORIGIN = "http://127.0.0.1:5173";

async function api(baseUrl, path, method = "GET", body, role = "CATALOG_EDITOR") {
  const res = await fetch(baseUrl + path, {
    method,
    headers: {
      ...(body !== undefined ? { "content-type": "application/json", origin: ORIGIN } : {}),
      "x-admin-role": role,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} (${data.code}): ${(data.problems || []).join("; ")}`);
  }
  return data;
}

async function main() {
  const server = createWorkshopServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    console.log("=== DEMO END-TO-END INABOOTH AI CREATIVE STUDIO ===\n");

    // 1. Generate dari Prompt
    const prompt = "Buat bingkai wisuda bernuansa krem dan hijau dengan ornamen daun";
    console.log(`[1/7] Generate desain dari prompt:\n      "${prompt}"`);
    const gen = await api(baseUrl, "/v1/admin/catalog/generator/generate", "POST", {
      prompt,
      format: "4r",
      slotCount: 4,
    });
    console.log(
      `      -> Tema: ${gen.theme.title.id} | Kategori: ${gen.frame.category} | Dimensi: ${gen.layout.dimensions.width}x${gen.layout.dimensions.height}px @ 300 DPI\n`,
    );

    // 2. Preview & Quality Validation
    console.log("[2/7] Render Preview dengan foto contoh & Validasi Kualitas (C6 & C9)...");
    const prev = await api(baseUrl, "/v1/admin/catalog/generator/preview", "POST", {
      palette: gen.frame.palette,
      layers: gen.frame.layers,
      layout: gen.layout,
    });
    console.log(
      `      -> Status Validasi: ${prev.qualityReport.passed ? "LOLOS" : "GAGAL"} | Dimensi: ${prev.qualityReport.checks.dimensions.actual} | 300 DPI: ${prev.qualityReport.checks.dpi300.ok} | Alpha: ${prev.qualityReport.checks.alphaChannel.ok}\n`,
    );

    // 3. Ekspor PNG 300 DPI Transparan
    console.log("[3/7] Ekspor PNG transparan 300 DPI siap cetak (C5)...");
    const exp = await api(baseUrl, "/v1/admin/catalog/generator/export", "POST", {
      palette: gen.frame.palette,
      layers: gen.frame.layers,
      layout: gen.layout,
    });
    console.log(
      `      -> Ukuran PNG: ${exp.qualityReport.checks.fileSizeBytes.value} bytes (${exp.dimensions.width}x${exp.dimensions.height} @ ${exp.dimensions.dpi} DPI)\n`,
    );

    // 4. Simpan Draf sebagai CATALOG_EDITOR
    console.log("[4/7] Menyimpan draf frame sebagai CATALOG_EDITOR (C7)...");
    const saved = await api(
      baseUrl,
      "/v1/admin/catalog/frames",
      "POST",
      {
        frame: {
          id: "frame_950",
          name: gen.frame.name,
          category: gen.frame.category,
          premium: false,
          filmSafe: false,
          palette: gen.frame.palette,
          layers: gen.frame.layers,
          label: gen.frame.label,
          rights: {
            author: "InaBooth AI Studio",
            license: "Original work for Inatechno (proprietary).",
            origin: "Demo E2E Script",
            created: "2026-12-29",
            licenseConfirmed: true,
          },
        },
        layout: gen.layout,
      },
      "CATALOG_EDITOR",
    );
    console.log(`      -> Tersimpan: ${saved.id} v${saved.version} (Status: ${saved.status}, Access: ${saved.access})\n`);

    // 5. Submit Review
    console.log("[5/7] Mengajukan review (DRAFT -> IN_REVIEW)...");
    const reviewed = await api(
      baseUrl,
      "/v1/admin/catalog/frames/frame_950/1/review",
      "POST",
      {},
      "CATALOG_EDITOR",
    );
    console.log(`      -> Status baru: ${reviewed.status}\n`);

    // 6. Approve & Publish sebagai OWNER
    console.log("[6/7] Menyetujui & Menerbitkan frame sebagai OWNER (IN_REVIEW -> APPROVED -> PUBLISHED)...");
    await api(baseUrl, "/v1/admin/catalog/frames/frame_950/1/approve", "POST", {}, "OWNER");
    const published = await api(
      baseUrl,
      "/v1/admin/catalog/frames/frame_950/1/publish",
      "POST",
      {},
      "OWNER",
    );
    console.log(`      -> Status baru: ${published.status} (Live: ${published.live})\n`);

    // 7. Cek Katalog Mobile Dev/Staging
    console.log("[7/7] Mengambil feed katalog aplikasi mobile InaBooth (C8)...");
    const mobile = await api(baseUrl, "/v1/catalog/mobile/frames", "GET");
    console.log(
      `      -> Channel: ${mobile.channel} | Catalog Version: ${mobile.catalogVersion} | Jumlah Frame Published: ${mobile.items.length}`,
    );
    console.log(`      -> Frame ditemukan di mobile feed: ${mobile.items[0].id} (${mobile.items[0].name.id})\n`);

    // Ringkasan Biaya & Usage
    const usage = await api(baseUrl, "/v1/admin/catalog/generator/usage", "GET");
    console.log(
      `=== DEMO SELESAI SUKSES (Total Request AI: ${usage.totalRequests}, Biaya Terukur: $${usage.totalSpentUsd.toFixed(6)}) ===`,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error("Demo gagal:", err);
  process.exit(1);
});
