// Local workshop adapter. The production Nest app has its own controllers,
// database, audit, and authentication. This entrypoint only binds to loopback.
const { createServer } = require("node:http");
const {
  inputFromDefinition,
  validateCampaign,
  validateFrame,
} = require("../../dist/catalog.js");
const {
  draftEntry,
  InvalidGeneratorDraft,
  prepareGeneratorDraft,
} = require("../../dist/generator-draft.js");
const {
  defaultCostManager,
  generateDesignFromPrompt,
  ProviderGuardError,
} = require("../../dist/ai-provider.js");
const { composeFramePng } = require("../../dist/composition-engine.js");
const { validateComposedFrame } = require("../../dist/quality-validator.js");
const { validateSmartLayout } = require("../../dist/smart-layout.js");

const base = "/v1/admin/catalog";
const adminOrigin = "http://127.0.0.1:5173";
const maxBody = 64 * 1024;

function send(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

class RequestError extends Error {
  constructor(status, code, problems) {
    super(code);
    Object.assign(this, { status, code, problems });
  }
}

async function readJson(request) {
  if (
    !/^application\/json(?:\s*;|$)/i.test(request.headers["content-type"] ?? "")
  ) {
    throw new RequestError(415, "INVALID_REQUEST");
  }
  const content = [];
  let total = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    total += chunk.length;
    if (total > maxBody) throw new RequestError(413, "REQUEST_TOO_LARGE");
    content.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(content).toString("utf8"));
  } catch {
    throw new RequestError(400, "INVALID_REQUEST");
  }
}

function createWorkshopServer() {
  const frames = new Map();
  const campaigns = new Map();
  let catalogVersion = 1;
  return createServer(async (request, response) => {
    try {
      const address = response.socket.localPort;
      if (
        ![new URL(adminOrigin).host, `127.0.0.1:${address}`].includes(
          request.headers.host,
        )
      ) {
        throw new RequestError(403, "FORBIDDEN");
      }
      if (request.method !== "GET" && request.headers.origin !== adminOrigin) {
        throw new RequestError(403, "CSRF_REJECTED");
      }
      const url = new URL(request.url, adminOrigin);
      const { pathname } = url;
      const method = request.method;
      const actorRole = String(
        request.headers["x-admin-role"] ?? "CATALOG_EDITOR",
      );
      const match = /^\/v1\/admin\/catalog\/frames\/(frame_\d{3})\/(\d+)$/.exec(
        pathname,
      );
      const actionMatch =
        /^\/v1\/admin\/catalog\/frames\/(frame_\d{3})\/(\d+)\/(review|approve|publish)$/.exec(
          pathname,
        );
      const campaignMatch =
        /^\/v1\/admin\/catalog\/campaigns\/([a-z0-9_]{3,40})$/.exec(pathname);

      // C8: Mobile dev/staging catalog feed (no rebuild required for new frames)
      if (method === "GET" && pathname === "/v1/catalog/mobile/frames") {
        const published = [...frames.values()]
          .filter((row) => row.status === "PUBLISHED")
          .sort((a, b) => a.id.localeCompare(b.id))
          .map((row) => ({
            id: row.id,
            version: row.version,
            name: row.name,
            access: row.access,
            sha256: row.sha256,
            publishedAt: row.publishedAt,
            definition: row.definition,
            layout: row.layout ?? null,
          }));
        return send(response, 200, {
          channel: "dev-staging",
          catalogVersion,
          items: published,
        });
      }

      // C1, C2, C3, C4, C10: Generate from prompt
      if (method === "POST" && pathname === `${base}/generator/generate`) {
        const body = await readJson(request);
        const generated = await generateDesignFromPrompt({
          prompt: body?.prompt ?? "",
          format: body?.format,
          slotCount: body?.slotCount,
          category: body?.category,
          variantSeed: body?.variantSeed,
          idempotencyKey: body?.idempotencyKey,
          actor: actorRole,
        });
        return send(response, 200, generated);
      }

      // C10: Usage & cost ledger
      if (method === "GET" && pathname === `${base}/generator/usage`) {
        return send(response, 200, defaultCostManager.getUsageSummary());
      }

      // C5, C6, C9: Preview with sample photos + quality validation
      if (method === "POST" && pathname === `${base}/generator/preview`) {
        const body = await readJson(request);
        if (!body?.layout || !body?.palette || !Array.isArray(body?.layers)) {
          throw new RequestError(422, "INVALID_REQUEST", [
            "palette, layers, dan layout wajib diisi.",
          ]);
        }
        const layoutProblems = validateSmartLayout(body.layout);
        if (layoutProblems.length) {
          throw new RequestError(422, "INVALID_LAYOUT", layoutProblems);
        }
        const preview = composeFramePng({
          palette: body.palette,
          layers: body.layers,
          layout: body.layout,
          titleText: body.titleText,
          footerText: body.footerText,
          withSamplePhotos: true,
        });
        const exportCheck = composeFramePng({
          palette: body.palette,
          layers: body.layers,
          layout: body.layout,
          titleText: body.titleText,
          footerText: body.footerText,
          withSamplePhotos: false,
        });
        const qualityReport = validateComposedFrame({
          pngBuffer: exportCheck.pngBuffer,
          layout: body.layout,
          frame: body.frame,
        });
        return send(response, 200, {
          previewPngBase64: preview.pngBuffer.toString("base64"),
          thumbnailPngBase64: exportCheck.thumbnailBuffer.toString("base64"),
          qualityReport,
        });
      }

      // C5, C9: Export 300 DPI transparent PNG + quality validation
      if (method === "POST" && pathname === `${base}/generator/export`) {
        const body = await readJson(request);
        if (!body?.layout || !body?.palette || !Array.isArray(body?.layers)) {
          throw new RequestError(422, "INVALID_REQUEST", [
            "palette, layers, dan layout wajib diisi.",
          ]);
        }
        const composed = composeFramePng({
          palette: body.palette,
          layers: body.layers,
          layout: body.layout,
          titleText: body.titleText,
          footerText: body.footerText,
          withSamplePhotos: false,
        });
        const qualityReport = validateComposedFrame({
          pngBuffer: composed.pngBuffer,
          layout: body.layout,
          frame: body.frame,
        });
        if (!qualityReport.passed) {
          throw new RequestError(
            422,
            "QUALITY_VALIDATION_FAILED",
            qualityReport.problems,
          );
        }
        return send(response, 200, {
          pngBase64: composed.pngBuffer.toString("base64"),
          thumbnailPngBase64: composed.thumbnailBuffer.toString("base64"),
          qualityReport,
          dimensions: { width: composed.width, height: composed.height, dpi: 300 },
        });
      }

      if (method === "POST" && pathname === `${base}/generator/validate`) {
        const { frame, campaign } = prepareGeneratorDraft(
          await readJson(request),
        );
        return send(response, 200, { frame, campaign });
      }
      if (method === "GET" && pathname === `${base}/frames`) {
        const offset = Number(url.searchParams.get("offset") ?? 0);
        const limit = Number(url.searchParams.get("limit") ?? 25);
        if (
          !Number.isSafeInteger(offset) ||
          offset < 0 ||
          !Number.isSafeInteger(limit) ||
          limit < 1 ||
          limit > 100
        ) {
          throw new RequestError(400, "INVALID_REQUEST");
        }
        const all = [...frames.values()].sort((a, b) =>
          a.id.localeCompare(b.id),
        );
        return send(response, 200, {
          items: all.slice(offset, offset + limit),
          nextOffset: offset + limit < all.length ? offset + limit : null,
        });
      }
      if (method === "GET" && match) {
        const row = frames.get(match[1]);
        if (!row || row.version !== Number(match[2]))
          throw new RequestError(404, "NOT_FOUND");
        return send(response, 200, row);
      }
      if (
        (method === "POST" && pathname === `${base}/frames`) ||
        (method === "PUT" && match)
      ) {
        const body = await readJson(request);
        const frame = body?.frame;
        const problems =
          typeof frame?.id === "string"
            ? validateFrame(frame)
            : ["invalid frame id"];
        if (problems.length)
          throw new RequestError(422, "INVALID_FRAME", problems);
        const existing = frames.get(frame.id);
        if (
          match &&
          (match[1] !== frame.id ||
            !existing ||
            existing.version !== Number(match[2]))
        ) {
          throw new RequestError(409, "NOT_DRAFT");
        }
        if (!match && existing) throw new RequestError(409, "DRAFT_EXISTS");
        const version = existing?.version ?? 1;
        const entry = draftEntry(
          {
            ...frame,
            rights: {
              author: frame.rights.author,
              license: frame.rights.license,
              origin: frame.rights.origin,
              created: frame.rights.created,
              licenseConfirmed: frame.rights.licenseConfirmed === true,
            },
          },
          version,
        );
        const row = {
          id: entry.id,
          version,
          name: entry.name,
          status: "DRAFT",
          live: false,
          scheduledFor: null,
          publishedAt: null,
          unpublishedAt: null,
          access: frame.premium ? "PRO" : "FREE",
          sha256: entry.sha256,
          previewCurrent: Boolean(body?.layout),
          definition: inputFromDefinition(entry),
          entry,
          layout: body?.layout ?? existing?.layout ?? null,
          updatedAt: new Date().toISOString(),
        };
        frames.set(row.id, row);
        return send(response, match ? 200 : 201, row);
      }
      // C7: Review -> Approve -> Publish workflow
      if (method === "POST" && actionMatch) {
        const [, frameId, verStr, action] = actionMatch;
        const row = frames.get(frameId);
        if (!row || row.version !== Number(verStr)) {
          throw new RequestError(404, "NOT_FOUND");
        }
        if (action === "review") {
          if (row.status !== "DRAFT") {
            throw new RequestError(409, "INVALID_TRANSITION", [
              "Hanya frame berstatus DRAFT yang dapat diajukan untuk review.",
            ]);
          }
          row.status = "IN_REVIEW";
          row.updatedAt = new Date().toISOString();
          return send(response, 200, row);
        }
        if (action === "approve") {
          if (!["OWNER", "OPERATIONS"].includes(actorRole)) {
            throw new RequestError(403, "FORBIDDEN", [
              "Persetujuan frame hanya diizinkan untuk peran OWNER atau OPERATIONS.",
            ]);
          }
          if (row.status !== "IN_REVIEW") {
            throw new RequestError(409, "INVALID_TRANSITION", [
              "Frame harus berstatus IN_REVIEW sebelum disetujui.",
            ]);
          }
          row.status = "APPROVED";
          row.approvedBy = actorRole;
          row.updatedAt = new Date().toISOString();
          return send(response, 200, row);
        }
        if (action === "publish") {
          if (!["OWNER", "OPERATIONS"].includes(actorRole)) {
            throw new RequestError(403, "FORBIDDEN", [
              "Publikasi frame hanya diizinkan untuk admin berwenang (OWNER/OPERATIONS).",
            ]);
          }
          if (row.status !== "APPROVED") {
            throw new RequestError(409, "INVALID_TRANSITION", [
              "Frame harus disetujui (APPROVED) sebelum dipublikasikan.",
            ]);
          }
          if (!row.definition?.rights?.licenseConfirmed) {
            throw new RequestError(422, "LICENSE_NOT_CONFIRMED", [
              "Hak lisensi komersial wajib dikonfirmasi sebelum publikasi.",
            ]);
          }
          row.status = "PUBLISHED";
          row.live = true;
          row.publishedAt = new Date().toISOString();
          row.updatedAt = row.publishedAt;
          catalogVersion += 1;
          return send(response, 200, row);
        }
      }
      if (method === "PUT" && campaignMatch) {
        const id = campaignMatch[1];
        const campaign = (await readJson(request))?.campaign;
        const problems =
          campaign && typeof campaign === "object"
            ? validateCampaign(id, campaign)
            : ["campaign required"];
        if (problems.length)
          throw new RequestError(422, "INVALID_CAMPAIGN", problems);
        const configuration = {
          title: { en: campaign.title.en, id: campaign.title.id },
          body: { en: campaign.body.en, id: campaign.body.id },
          frameIds: campaign.frameIds,
          start: campaign.start,
          end: campaign.end,
        };
        const row = { id, status: "DRAFT", configuration, publishedAt: null };
        campaigns.set(id, row);
        return send(response, 200, row);
      }
      if (method === "GET" && pathname === `${base}/campaigns`) {
        return send(response, 200, {
          items: [...campaigns.values()],
          nextOffset: null,
        });
      }
      throw new RequestError(404, "NOT_FOUND");
    } catch (error) {
      if (error instanceof ProviderGuardError) {
        return send(response, error.status, {
          code: error.code,
          problems: error.problems,
        });
      }
      if (error instanceof InvalidGeneratorDraft) {
        return send(response, 422, {
          code: "INVALID_FRAME",
          problems: error.problems,
        });
      }
      if (error instanceof RequestError) {
        return send(response, error.status, {
          code: error.code,
          problems: error.problems,
        });
      }
      send(response, 500, { code: "INTERNAL" });
    }
  });
}

if (require.main === module) {
  createWorkshopServer().listen(3070, "127.0.0.1", () => {
    console.log("API latihan InaBooth di http://127.0.0.1:3070");
  });
}

module.exports = { createWorkshopServer };
