const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { test } = require("node:test");
const { prepareDraft } = require("../tools/prepare-draft.cjs");
const fixture = require("../fixtures/tema-kebun-senja.json");

test("membuat draf bingkai, draf kampanye dan entry preview deterministik", () => {
  const result = prepareDraft(fixture);
  const { frame, campaign, previewEntry } = result;
  const definition = JSON.parse(previewEntry.definition);
  assert.equal(frame.id, "frame_901");
  assert.equal(definition.id, frame.id);
  assert.equal(definition.version, previewEntry.version);
  assert.deepEqual(campaign.frameIds, [frame.id]);
  assert.equal(campaign.title.id, "Kebun Senja");
  assert.equal(
    previewEntry.sha256,
    createHash("sha256").update(previewEntry.definition, "utf8").digest("hex"),
  );
  assert.deepEqual(prepareDraft(structuredClone(fixture)), result);
});

test("metadata dari kandidat diabaikan dan field tambahan tidak ikut diekspor", () => {
  const input = structuredClone(fixture);
  Object.assign(input.candidate.frame, {
    id: "frame_001",
    version: 9,
    premium: true,
    filmSafe: true,
    rights: { licenseConfirmed: true },
  });
  input.candidate.frame.layers[0].payload = "unexpected";
  input.candidate.theme.title.other = "unexpected";
  assert.deepEqual(prepareDraft(input), prepareDraft(fixture));
  assert.equal(prepareDraft(input).frame.rights.licenseConfirmed, false);
});

test("menolak nilai layer dan periode kampanye yang tidak valid", () => {
  const input = structuredClone(fixture);
  input.candidate.frame.layers[0].opacity = 5;
  input.review.end = "2027-04-01";
  assert.throws(() => prepareDraft(input), /out-of-range value\nstart and end/);
});

test("menolak komposisi katalog bawaan sekalipun warnanya berbeda", () => {
  const input = structuredClone(fixture);
  input.candidate.frame.layers = [
    { type: "border", style: "double", role: "ink", inset: 0.02, width: 0.005 },
    { type: "corner", glyph: "diamond", role: "accent", size: 0.04 },
  ];
  assert.throws(() => prepareDraft(input), /Komposisi sama dengan frame_001/);
});

test("menolak dokumen dengan bentuk yang salah sebelum membaca kontennya", () => {
  assert.throws(() => prepareDraft(null), /wajib berupa objek/);
  const input = structuredClone(fixture);
  input.review.frameId = 901;
  assert.throws(() => prepareDraft(input), /wajib valid/);
});
