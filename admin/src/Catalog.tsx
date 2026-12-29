import { useState, type FormEvent } from "react";
import { ApiFailure, call, can, type Role } from "./api";
import { useT } from "./i18n";
import {
  GeneratorImport,
  CampaignDraftAction,
  type GeneratorProposal,
} from "./GeneratorImport";
import { GeneratorStudio, type SmartLayout } from "./GeneratorStudio";
import { Empty, ErrorNote, Loader, MoreButton, useLoad, usePaged } from "./ui";

export type FrameInput = {
  id: string;
  name: { en: string; id: string };
  category: string;
  premium: boolean;
  filmSafe: boolean;
  palette: Record<string, number>;
  layers: Record<string, unknown>[];
  label: { en: string; id: string } | null;
  rights: {
    author: string;
    license: string;
    origin: string;
    created: string;
    licenseConfirmed: boolean;
  };
};

export type FrameRow = {
  id: string;
  version: number;
  name: { en: string; id: string };
  status: "DRAFT" | "IN_REVIEW" | "APPROVED" | "PUBLISHED" | "UNPUBLISHED";
  live: boolean;
  scheduledFor: string | null;
  publishedAt: string | null;
  access: "FREE" | "PRO";
  sha256: string;
  previewCurrent: boolean;
  definition: FrameInput;
  entry: unknown;
};

export const categories = [
  "minimalist",
  "korean",
  "retro",
  "couple",
  "nusantara",
  "birthday",
  "graduation",
  "seasonal",
  "cute",
];
const paletteKeys = ["paper", "ink", "accent", "accent2", "soft"];
const hex = (argb: number) =>
  `#${(argb & 0xffffff).toString(16).padStart(6, "0")}`;
const argb = (value: string) =>
  (0xff000000 + parseInt(value.slice(1), 16)) >>> 0;

const blank = (): FrameInput => ({
  id: "",
  name: { en: "", id: "" },
  category: "seasonal",
  premium: false,
  filmSafe: false,
  palette: {
    paper: 0xfffff8ec,
    ink: 0xff2b2540,
    accent: 0xff7257f5,
    accent2: 0xfff5a7cf,
    soft: 0xffe9dcc6,
  },
  layers: [
    { type: "border", style: "rule", role: "ink", inset: 0.02, width: 0.005 },
    { type: "corner", glyph: "diamond", role: "accent", size: 0.04 },
  ],
  label: null,
  rights: {
    author: "",
    license: "Original work for Inatechno (proprietary).",
    origin: "",
    created: new Date().toISOString().slice(0, 10),
    licenseConfirmed: false,
  },
});

function FrameForm({
  initial,
  layout,
  onSaved,
  onCancel,
  existing,
}: {
  initial: FrameInput;
  layout?: SmartLayout;
  existing?: { version: number };
  onSaved: (row: FrameRow) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [frame, setFrame] = useState(initial);
  const [layers, setLayers] = useState(JSON.stringify(initial.layers, null, 2));
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const set = (change: Partial<FrameInput>) =>
    setFrame((f) => ({ ...f, ...change }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(undefined);
    let parsed: unknown;
    try {
      parsed = JSON.parse(layers);
    } catch {
      setError(new ApiFailure("INVALID_FRAME", 0, ["layers: invalid JSON"]));
      return;
    }
    setBusy(true);
    try {
      const body = { frame: { ...frame, layers: parsed }, ...(layout ? { layout } : {}) };
      const row = existing
        ? await call<FrameRow>(
            "PUT",
            `/v1/admin/catalog/frames/${frame.id}/${existing.version}`,
            body,
          )
        : await call<FrameRow>("POST", "/v1/admin/catalog/frames", body);
      onSaved(row);
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card">
      <h3>{existing ? t("edit") : t("newDraft")}</h3>
      <label>
        {t("id")}
        <input
          required
          pattern="frame_[0-9]{3}"
          placeholder="frame_061"
          value={frame.id}
          disabled={!!existing}
          onChange={(e) => set({ id: e.target.value })}
        />
      </label>
      <div className="row">
        <label>
          {t("nameEn")}
          <input
            required
            maxLength={32}
            value={frame.name.en}
            onChange={(e) =>
              set({ name: { ...frame.name, en: e.target.value } })
            }
          />
        </label>
        <label>
          {t("nameId")}
          <input
            required
            maxLength={32}
            value={frame.name.id}
            onChange={(e) =>
              set({ name: { ...frame.name, id: e.target.value } })
            }
          />
        </label>
      </div>
      <label>
        {t("category")}
        <select
          value={frame.category}
          onChange={(e) => set({ category: e.target.value })}
        >
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={frame.premium}
          onChange={(e) => set({ premium: e.target.checked })}
        />
        {t("premium")}
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={frame.filmSafe}
          onChange={(e) => set({ filmSafe: e.target.checked })}
        />
        {t("filmSafe")}
      </label>
      <fieldset>
        <legend>{t("palette")}</legend>
        <div className="row">
          {paletteKeys.map((key) => (
            <label key={key}>
              {key}
              <input
                type="color"
                value={hex(frame.palette[key])}
                onChange={(e) =>
                  set({
                    palette: { ...frame.palette, [key]: argb(e.target.value) },
                  })
                }
              />
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        {t("layers")}
        <textarea
          rows={10}
          spellCheck={false}
          value={layers}
          onChange={(e) => setLayers(e.target.value)}
        />
      </label>
      <div className="row">
        <label>
          {t("labelEn")}
          <input
            maxLength={24}
            value={frame.label?.en ?? ""}
            onChange={(e) =>
              set({
                label:
                  e.target.value || frame.label?.id
                    ? { en: e.target.value, id: frame.label?.id ?? "" }
                    : null,
              })
            }
          />
        </label>
        <label>
          {t("labelId")}
          <input
            maxLength={24}
            value={frame.label?.id ?? ""}
            onChange={(e) =>
              set({
                label:
                  e.target.value || frame.label?.en
                    ? { en: frame.label?.en ?? "", id: e.target.value }
                    : null,
              })
            }
          />
        </label>
      </div>
      <fieldset>
        <legend>{t("license")}</legend>
        <label>
          {t("author")}
          <input
            required
            maxLength={200}
            value={frame.rights.author}
            onChange={(e) =>
              set({ rights: { ...frame.rights, author: e.target.value } })
            }
          />
        </label>
        <label>
          {t("license")}
          <input
            required
            maxLength={400}
            value={frame.rights.license}
            onChange={(e) =>
              set({ rights: { ...frame.rights, license: e.target.value } })
            }
          />
        </label>
        <label>
          {t("origin")}
          <input
            required
            maxLength={400}
            value={frame.rights.origin}
            onChange={(e) =>
              set({ rights: { ...frame.rights, origin: e.target.value } })
            }
          />
        </label>
        <label>
          {t("created")}
          <input
            type="date"
            required
            value={frame.rights.created}
            onChange={(e) =>
              set({ rights: { ...frame.rights, created: e.target.value } })
            }
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={frame.rights.licenseConfirmed}
            onChange={(e) =>
              set({
                rights: { ...frame.rights, licenseConfirmed: e.target.checked },
              })
            }
          />
          {t("licenseConfirmed")}
        </label>
      </fieldset>
      <ErrorNote error={error} />
      <div className="row">
        <button type="submit" disabled={busy}>
          {t("save")}
        </button>
        <button type="button" onClick={onCancel}>
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}

function DraftDetail({
  row,
  roles,
  editable,
  onChanged,
}: {
  row: FrameRow;
  roles: Role[];
  editable: boolean;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState<unknown>();
  const [actionBusy, setActionBusy] = useState(false);
  const t = useT();
  if (editing) {
    return (
      <FrameForm
        initial={row.definition}
        existing={{ version: row.version }}
        onSaved={() => {
          setEditing(false);
          onChanged();
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }
  const runTransition = async (action: "review" | "approve" | "publish") => {
    setActionError(undefined);
    setActionBusy(true);
    try {
      await call("POST", `/v1/admin/catalog/frames/${row.id}/${row.version}/${action}`, {});
      onChanged();
    } catch (err) {
      setActionError(err);
    } finally {
      setActionBusy(false);
    }
  };
  const canApproveOrPublish = roles.some(
    (r) => r === "OWNER" || r === "OPERATIONS",
  );
  const download = () => {
    const blob = new Blob([JSON.stringify(row.entry, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${row.id}@${row.version}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className="card" aria-label={row.id}>
      <h3>
        {row.name.id} / {row.name.en}
      </h3>
      <p>
        {row.id} · v{row.version} · {row.status} · {row.access}
      </p>
      <p className="muted">SHA-256 {row.sha256}</p>
      <ErrorNote error={actionError} />
      <div className="row">
        <button type="button" onClick={download}>
          {t("download")}
        </button>
        {editable && row.status === "DRAFT" && (
          <>
            <button type="button" onClick={() => setEditing(true)}>
              {t("edit")}
            </button>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => void runTransition("review")}
            >
              Submit Review
            </button>
          </>
        )}
        {canApproveOrPublish && row.status === "IN_REVIEW" && (
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => void runTransition("approve")}
          >
            Approve
          </button>
        )}
        {canApproveOrPublish && row.status === "APPROVED" && (
          <button
            type="button"
            disabled={actionBusy}
            onClick={() => void runTransition("publish")}
          >
            Publish
          </button>
        )}
      </div>
    </section>
  );
}

export function Catalog({ roles }: { roles: Role[] }) {
  const t = useT();
  const frames = usePaged<FrameRow>("/v1/admin/catalog/frames");
  const [selected, setSelected] = useState<string>();
  const [initial, setInitial] = useState<FrameInput>();
  const [layout, setLayout] = useState<SmartLayout>();
  const [proposal, setProposal] = useState<GeneratorProposal>();
  const [savedThemeFrame, setSavedThemeFrame] = useState<{
    id: string;
    proposal: GeneratorProposal;
  }>();
  const detail = useLoad<FrameRow>(
    selected ? `/v1/admin/catalog/frames/${selected}` : null,
  );
  const refresh = () => {
    void frames.reload();
    void detail.reload();
  };

  return (
    <section>
      <h2>{t("catalog")}</h2>
      {can.editCatalog(roles) && !initial && (
        <>
          <GeneratorStudio
            onUseDraft={(frame, generatedLayout) => {
              setProposal(undefined);
              setLayout(generatedLayout);
              setInitial(frame);
            }}
          />
          <button
            type="button"
            onClick={() => {
              setProposal(undefined);
              setLayout(undefined);
              setInitial(blank());
            }}
          >
            {t("newDraft")}
          </button>
          <GeneratorImport
            onValidated={(result) => {
              setProposal(result);
              setLayout(undefined);
              setInitial(result.frame);
            }}
          />
        </>
      )}
      {initial && (
        <FrameForm
          initial={initial}
          layout={layout}
          onSaved={(row) => {
            setInitial(undefined);
            setLayout(undefined);
            setSavedThemeFrame(proposal ? { id: row.id, proposal } : undefined);
            setProposal(undefined);
            setSelected(`${row.id}/${row.version}`);
            void frames.reload();
          }}
          onCancel={() => {
            setInitial(undefined);
            setLayout(undefined);
            setProposal(undefined);
          }}
        />
      )}
      {can.editCatalog(roles) && savedThemeFrame && (
        <CampaignDraftAction
          key={savedThemeFrame.id}
          campaign={savedThemeFrame.proposal.campaign}
          frameId={savedThemeFrame.id}
        />
      )}
      <ErrorNote error={frames.error} onRetry={frames.reload} />
      <table>
        <thead>
          <tr>
            <th scope="col">{t("id")}</th>
            <th scope="col">{t("version")}</th>
            <th scope="col">{t("nameEn")}</th>
            <th scope="col">{t("status")}</th>
          </tr>
        </thead>
        <tbody>
          {frames.items.map((row) => (
            <tr key={`${row.id}@${row.version}`}>
              <td>
                <button
                  type="button"
                  className="link"
                  onClick={() => setSelected(`${row.id}/${row.version}`)}
                >
                  {row.id}
                </button>
              </td>
              <td>{row.version}</td>
              <td>{row.name.en}</td>
              <td>
                {row.status}
                {row.live ? ` · ${t("live")}` : ""}
                {row.scheduledFor ? ` · ${t("scheduled")}` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Empty
        show={!frames.loading && !frames.error && frames.items.length === 0}
      />
      <MoreButton more={frames.more} loading={frames.loading} />
      {selected && (
        <Loader
          loading={detail.loading}
          error={detail.error}
          onRetry={detail.reload}
        >
          {detail.data && (
            <DraftDetail
              key={selected}
              row={detail.data}
              roles={roles}
              editable={can.editCatalog(roles)}
              onChanged={refresh}
            />
          )}
        </Loader>
      )}
    </section>
  );
}
