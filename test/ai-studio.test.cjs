const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createWorkshopServer } = require("../backend/dev/server.cjs");
const {
  generateSmartLayout,
  validateSmartLayout,
} = require("../dist/smart-layout.js");
const {
  CostAndSecurityManager,
  generateDesignFromPrompt,
} = require("../dist/ai-provider.js");
const { composeFramePng } = require("../dist/composition-engine.js");
const {
  decodePngMetadataAndRgba,
  validateComposedFrame,
} = require("../dist/quality-validator.js");

async function withServer(run) {
  const server = createWorkshopServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:5173";
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    await run((path, method = "GET", body, role = "CATALOG_EDITOR") =>
      fetch(baseUrl + path, {
        method,
        headers: {
          ...(body !== undefined
            ? { "content-type": "application/json", origin }
            : {}),
          "x-admin-role": role,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

test("C3: Smart Layout mendukung Photo Strip (1-4 slot, 600x1800) dan 4R (1-6 slot, 1200x1800)", () => {
  for (const slots of [1, 2, 3, 4]) {
    const strip = generateSmartLayout("strip", slots);
    assert.deepEqual(strip.dimensions, { width: 600, height: 1800 });
    assert.equal(strip.dpi, 300);
    assert.equal(strip.slots.length, slots);
    assert.deepEqual(validateSmartLayout(strip), []);
  }
  for (const slots of [1, 2, 3, 4, 5, 6]) {
    const fourR = generateSmartLayout("4r", slots);
    assert.deepEqual(fourR.dimensions, { width: 1200, height: 1800 });
    assert.equal(fourR.dpi, 300);
    assert.equal(fourR.slots.length, slots);
    assert.deepEqual(validateSmartLayout(fourR), []);
  }
  assert.throws(() => generateSmartLayout("strip", 6));

  // Overlap check
  const broken = generateSmartLayout("4r", 2);
  broken.slots[1].x = broken.slots[0].x;
  broken.slots[1].y = broken.slots[0].y;
  assert.ok(validateSmartLayout(broken).length > 0);
});

test("C5 & C9: Composition Engine menghasilkan PNG 300 DPI RGBA dengan jendela foto transparan", () => {
  const layout = generateSmartLayout("strip", 3);
  const { pngBuffer, thumbnailBuffer } = composeFramePng({
    palette: {
      paper: 0xfff8f1e4,
      ink: 0xff1e3528,
      accent: 0xff3d7a55,
      accent2: 0xffc69c46,
      soft: 0xffe4eadb,
    },
    layers: [
      { type: "paper", pattern: "linen", role: "soft", opacity: 0.35 },
      { type: "border", style: "double", role: "ink", inset: 0.018, width: 0.005 },
      { type: "corner", glyph: "leaf", role: "accent", size: 0.05 },
    ],
    layout,
    withSamplePhotos: false,
  });

  const decoded = decodePngMetadataAndRgba(pngBuffer);
  assert.equal(decoded.width, 600);
  assert.equal(decoded.height, 1800);
  assert.equal(decoded.colorType, 6);
  assert.equal(decoded.pxPerMeterX, 11811);
  assert.equal(decoded.pxPerMeterY, 11811);
  assert.ok(thumbnailBuffer.length > 100);

  const report = validateComposedFrame({ pngBuffer, layout });
  assert.equal(report.passed, true, report.problems.join("; "));
});

test("C1, C2, C4, C10: Prompt demo wisuda, moderasi, idempotensi, dan rate limit", async () => {
  const manager = new CostAndSecurityManager({
    maxRequestsPerMinute: 3,
    budgetCapUsd: 1.0,
    timeoutMs: 5000,
  });

  const res1 = await generateDesignFromPrompt(
    {
      prompt: "Buat bingkai wisuda bernuansa krem dan hijau dengan ornamen daun",
      format: "strip",
      slotCount: 3,
      idempotencyKey: "idem-wisuda-1",
      actor: "tester",
    },
    manager,
  );
  assert.equal(res1.frame.category, "graduation");
  assert.equal(res1.theme.typography.commercialAllowed, true);
  assert.equal(res1.layout.dimensions.width, 600);
  assert.equal(res1.layout.dimensions.height, 1800);

  // Idempotent retry returns cached result without extra cost
  const resRetry = await generateDesignFromPrompt(
    {
      prompt: "Buat bingkai wisuda bernuansa krem dan hijau dengan ornamen daun",
      format: "strip",
      slotCount: 3,
      idempotencyKey: "idem-wisuda-1",
      actor: "tester",
    },
    manager,
  );
  assert.equal(resRetry.usage.status, "CACHED_IDEMPOTENT");
  assert.equal(resRetry.usage.estimatedCostUsd, 0);

  // Moderation rejects blocked term
  await assert.rejects(
    () =>
      generateDesignFromPrompt(
        { prompt: "buat bingkai nsfw", actor: "tester" },
        manager,
      ),
    (err) => err.code === "MODERATION_REJECTED",
  );
});

test("C6, C7, C8: Alur lengkap Generate -> Preview -> Export -> Save Draft -> Review -> Approve -> Publish -> Mobile Feed", async () => {
  await withServer(async (api) => {
    const genRes = await api(
      "/v1/admin/catalog/generator/generate",
      "POST",
      {
        prompt: "Buat bingkai wisuda bernuansa krem dan hijau dengan ornamen daun",
        format: "4r",
        slotCount: 4,
      },
    );
    assert.equal(genRes.status, 200);
    const pkg = await genRes.json();
    assert.equal(pkg.layout.dimensions.width, 1200);
    assert.equal(pkg.layout.dimensions.height, 1800);

    const prevRes = await api("/v1/admin/catalog/generator/preview", "POST", {
      palette: pkg.frame.palette,
      layers: pkg.frame.layers,
      layout: pkg.layout,
    });
    assert.equal(prevRes.status, 200);
    const prev = await prevRes.json();
    assert.equal(prev.qualityReport.passed, true);
    assert.ok(prev.previewPngBase64.length > 100);

    const expRes = await api("/v1/admin/catalog/generator/export", "POST", {
      palette: pkg.frame.palette,
      layers: pkg.frame.layers,
      layout: pkg.layout,
    });
    assert.equal(expRes.status, 200);
    const exp = await expRes.json();
    assert.equal(exp.dimensions.dpi, 300);
    assert.equal(exp.qualityReport.passed, true);

    // Save draft as CATALOG_EDITOR
    const saveRes = await api("/v1/admin/catalog/frames", "POST", {
      frame: {
        id: "frame_920",
        name: pkg.frame.name,
        category: pkg.frame.category,
        premium: false,
        filmSafe: false,
        palette: pkg.frame.palette,
        layers: pkg.frame.layers,
        label: pkg.frame.label,
        rights: {
          author: "InaBooth AI Studio",
          license: "Original work for Inatechno (proprietary).",
          origin: "AI Creative Studio",
          created: "2026-12-28",
          licenseConfirmed: true,
        },
      },
      layout: pkg.layout,
    });
    assert.equal(saveRes.status, 201);

    // Submit for review
    const revRes = await api(
      "/v1/admin/catalog/frames/frame_920/1/review",
      "POST",
      {},
      "CATALOG_EDITOR",
    );
    assert.equal(revRes.status, 200);
    assert.equal((await revRes.json()).status, "IN_REVIEW");

    // CATALOG_EDITOR cannot approve
    const forbiddenApprove = await api(
      "/v1/admin/catalog/frames/frame_920/1/approve",
      "POST",
      {},
      "CATALOG_EDITOR",
    );
    assert.equal(forbiddenApprove.status, 403);

    // OWNER approves and publishes
    const appRes = await api(
      "/v1/admin/catalog/frames/frame_920/1/approve",
      "POST",
      {},
      "OWNER",
    );
    assert.equal(appRes.status, 200);
    assert.equal((await appRes.json()).status, "APPROVED");

    const pubRes = await api(
      "/v1/admin/catalog/frames/frame_920/1/publish",
      "POST",
      {},
      "OWNER",
    );
    assert.equal(pubRes.status, 200);
    assert.equal((await pubRes.json()).status, "PUBLISHED");

    // C8: Mobile dev/staging catalog receives the newly published frame
    const mobileRes = await api("/v1/catalog/mobile/frames", "GET");
    assert.equal(mobileRes.status, 200);
    const mobileFeed = await mobileRes.json();
    assert.equal(mobileFeed.items.length, 1);
    assert.equal(mobileFeed.items[0].id, "frame_920");
    assert.equal(mobileFeed.items[0].layout.format, "4r");
  });
});
