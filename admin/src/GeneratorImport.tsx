import { useContext, useState, type FormEvent } from "react";
import { call, ApiFailure } from "./api";
import type { FrameInput } from "./Catalog";
import { LangContext } from "./i18n";
import { ErrorNote } from "./ui";

export type GeneratorProposal = {
  frame: FrameInput;
  campaign: {
    id: string;
    title: { id: string; en: string };
    body: { id: string; en: string };
    frameIds: string[];
    start: string;
    end: string;
  };
};

export function GeneratorImport({
  onValidated,
}: {
  onValidated: (proposal: GeneratorProposal) => void;
}) {
  const id = useContext(LangContext) === "id";
  const [file, setFile] = useState<File>();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);

  const validate = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    setError(undefined);
    setBusy(true);
    try {
      if (file.size > 64 * 1024) {
        throw new ApiFailure("INVALID_FRAME", 413, [
          id ? "Ukuran JSON maksimal 64 KiB." : "JSON may not exceed 64 KiB.",
        ]);
      }
      const text = await file.text();
      let input: unknown;
      try {
        input = JSON.parse(text);
      } catch {
        throw new ApiFailure("INVALID_FRAME", 422, [
          id
            ? "Berkas harus berisi JSON valid."
            : "The file must contain valid JSON.",
        ]);
      }
      const proposal = await call<GeneratorProposal>(
        "POST",
        "/v1/admin/catalog/generator/validate",
        input,
      );
      onValidated(proposal);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={validate}>
      <h3>{id ? "Impor kandidat generator" : "Import generator candidate"}</h3>
      <label>
        {id ? "Berkas kandidat JSON" : "Candidate JSON file"}
        <input
          type="file"
          accept=".json,application/json"
          required
          disabled={busy}
          onChange={(event) => setFile(event.target.files?.[0])}
        />
      </label>
      <ErrorNote error={error} />
      <button type="submit" disabled={!file || busy}>
        {busy
          ? id
            ? "Memvalidasi…"
            : "Validating…"
          : id
            ? "Validasi dan tinjau"
            : "Validate and review"}
      </button>
    </form>
  );
}

export function CampaignDraftAction({
  campaign: { id: campaignId, ...campaign },
  frameId,
}: {
  campaign: GeneratorProposal["campaign"];
  frameId: string;
}) {
  const lang = useContext(LangContext);
  const id = lang === "id";
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = async () => {
    setError(undefined);
    setBusy(true);
    try {
      await call("PUT", `/v1/admin/catalog/campaigns/${campaignId}`, {
        campaign: { ...campaign, frameIds: [frameId] },
      });
      setSaved(true);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h3>{campaign.title[lang]}</h3>
      <p>{campaign.body[lang]}</p>
      <p>
        {campaign.start} – {campaign.end} · {frameId}
      </p>
      <ErrorNote error={error} />
      {saved ? (
        <p role="status">
          {id ? "Draf tema tersimpan." : "Theme draft saved."}
        </p>
      ) : (
        <button type="button" onClick={() => void save()} disabled={busy}>
          {busy
            ? id
              ? "Menyimpan…"
              : "Saving…"
            : id
              ? "Simpan draf tema"
              : "Save theme draft"}
        </button>
      )}
    </section>
  );
}
