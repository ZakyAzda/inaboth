const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createWorkshopServer } = require("../backend/dev/server.cjs");
const fixture = require("../fixtures/tema-kebun-senja.json");

async function withServer(run) {
  const server = createWorkshopServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}/v1/admin/catalog`;
  try {
    await run((path, method = "GET", body, origin = "http://127.0.0.1:5173") =>
      fetch(base + path, {
        method,
        headers:
          body === undefined
            ? {}
            : { "content-type": "application/json", origin },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

test("validasi JSON, simpan/ubah/baca bingkai, dan simpan tema terkait", async () => {
  await withServer(async (api) => {
    const result = await api("/generator/validate", "POST", fixture);
    assert.equal(result.status, 200);
    const {
      frame,
      campaign: { id, ...campaign },
    } = await result.json();
    assert.equal(frame.rights.licenseConfirmed, false);
    const created = await api("/frames", "POST", { frame });
    assert.equal(created.status, 201);
    const row = await created.json();
    assert.equal(row.status, "DRAFT");
    frame.name.id = "Bunga Sore";
    const updated = await api(`/frames/${row.id}/${row.version}`, "PUT", {
      frame,
    });
    assert.equal(updated.status, 200);
    assert.equal((await updated.json()).name.id, "Bunga Sore");
    const listed = await api("/frames?limit=1");
    assert.equal((await listed.json()).items.length, 1);
    const detail = await api(`/frames/${row.id}/${row.version}`);
    assert.equal((await detail.json()).name.id, "Bunga Sore");
    assert.equal(
      (await api(`/campaigns/${id}`, "PUT", { campaign })).status,
      200,
    );
    assert.equal(
      (await (await api("/campaigns")).json()).items[0].configuration
        .frameIds[0],
      row.id,
    );
    assert.equal((await api("/frames", "POST", { frame })).status, 409);
  });
});

test("menolak sumber lain, kandidat rusak dan panggilan publish", async () => {
  await withServer(async (api) => {
    const originRejected = await api(
      "/generator/validate",
      "POST",
      fixture,
      "http://example.com",
    );
    assert.equal(originRejected.status, 403);
    const invalid = await api("/generator/validate", "POST", {});
    assert.equal(invalid.status, 422);
    assert.equal((await invalid.json()).code, "INVALID_FRAME");
    assert.equal(
      (await api("/frames/frame_901/1/publish", "POST", {})).status,
      404,
    );
  });
});
