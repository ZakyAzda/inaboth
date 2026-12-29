import { createHash } from "node:crypto";
import {
  canonicalDefinition,
  signatureOf,
  validateCampaign,
  validateFrame,
  type CampaignInput,
  type FrameInput,
} from "./catalog";
import vocabulary from "./catalog-vocabulary.json";

const bundledSignatures: Record<string, string> = vocabulary.bundledSignatures;
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export class InvalidGeneratorDraft extends Error {
  constructor(readonly problems: string[]) {
    super(problems.join("\n"));
  }
}

export function draftEntry(frame: FrameInput, version: number) {
  const definition = canonicalDefinition(frame, version);
  return {
    id: frame.id,
    version,
    name: { en: frame.name.en, id: frame.name.id },
    rights: frame.rights,
    definition,
    sha256: createHash("sha256").update(definition, "utf8").digest("hex"),
  };
}

/** Converts editor-reviewed candidate input to catalog DTOs. No writes. */
export function prepareGeneratorDraft(input: unknown) {
  if (
    !isObject(input) ||
    !isObject(input.candidate) ||
    !isObject(input.candidate.frame) ||
    !isObject(input.candidate.theme) ||
    !isObject(input.review)
  ) {
    throw new InvalidGeneratorDraft([
      "Isi candidate.frame, candidate.theme dan review wajib berupa objek.",
    ]);
  }
  const { review } = input;
  const { name, category, palette, layers, label } = input.candidate.frame;
  const { title, body } = input.candidate.theme;
  if (
    typeof review.frameId !== "string" ||
    typeof review.campaignId !== "string" ||
    typeof review.version !== "number" ||
    !Number.isSafeInteger(review.version) ||
    review.version < 1
  ) {
    throw new InvalidGeneratorDraft([
      "ID bingkai, ID kampanye dan versi latihan wajib valid.",
    ]);
  }

  const frame = {
    id: review.frameId,
    name,
    category,
    palette,
    layers,
    label: label ?? null,
    premium: review.premium,
    filmSafe: review.filmSafe,
    rights: {
      author: "InaBooth Dev",
      license: "Fixture latihan lokal; hak publikasi belum dikonfirmasi.",
      origin: "Contoh sintetis handoff InaBooth",
      created: review.created,
      licenseConfirmed: false,
    },
  } as FrameInput;
  const campaign = {
    title,
    body,
    frameIds: [frame.id],
    start: review.start,
    end: review.end,
  } as CampaignInput;

  const problems = [
    ...validateFrame(frame),
    ...validateCampaign(review.campaignId, campaign),
  ];
  if (problems.length) throw new InvalidGeneratorDraft(problems);
  const bundled = bundledSignatures[signatureOf(frame.layers)];
  if (bundled) {
    throw new InvalidGeneratorDraft([`Komposisi sama dengan ${bundled}.`]);
  }

  const entry = draftEntry(frame, review.version);
  const normalized = JSON.parse(entry.definition);
  return {
    frame: {
      id: normalized.id,
      name: entry.name,
      category: normalized.category,
      premium: normalized.premium,
      filmSafe: normalized.filmSafe,
      palette: normalized.palette,
      layers: normalized.layers,
      label: normalized.label.en === null ? null : normalized.label,
      rights: frame.rights,
    } as FrameInput,
    campaign: {
      id: review.campaignId,
      title: { en: campaign.title.en, id: campaign.title.id },
      body: { en: campaign.body.en, id: campaign.body.id },
      frameIds: campaign.frameIds,
      start: campaign.start,
      end: campaign.end,
    },
    previewEntry: entry,
  };
}
