import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { CampaignDraftAction, GeneratorImport } from "./GeneratorImport";

const campaign = {
  id: "tema_uji",
  title: { en: "Garden", id: "Taman" },
  body: { en: "Leaves", id: "Daun" },
  frameIds: ["frame_901"],
  start: "2027-05-01",
  end: "2027-05-15",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("imports a candidate through the same-origin endpoint and returns it for editing", async () => {
  const frame = { id: "frame_901", name: { en: "Garden", id: "Taman" } };
  const fetch = vi.fn(async () => Response.json({ frame, campaign }));
  vi.stubGlobal("fetch", fetch);
  const onValidated = vi.fn();
  render(<GeneratorImport onValidated={onValidated} />);
  const file = Object.assign(new File(["{}"], "candidate.json"), {
    text: async () => '{"candidate": {}}',
  });

  const button = screen.getByRole("button", { name: "Validate and review" });
  fireEvent.change(screen.getByLabelText("Candidate JSON file"), {
    target: { files: [file] },
  });
  expect((button as HTMLButtonElement).disabled).toBe(false);
  fireEvent.submit((button as HTMLButtonElement).form!);
  await vi.waitFor(() => {
    expect(onValidated).toHaveBeenCalledWith({ frame, campaign });
  });
  expect(fetch).toHaveBeenCalledWith(
    "/v1/admin/catalog/generator/validate",
    expect.objectContaining({ method: "POST", body: '{"candidate":{}}' }),
  );
});

test("waits for the campaign write and uses the saved frame id", async () => {
  const fetch = vi.fn(async () => Response.json({ status: "DRAFT" }));
  vi.stubGlobal("fetch", fetch);
  render(<CampaignDraftAction campaign={campaign} frameId="frame_902" />);
  fireEvent.click(screen.getByRole("button", { name: "Save theme draft" }));
  expect((await screen.findByRole("status")).textContent).toBe(
    "Theme draft saved.",
  );
  expect(fetch).toHaveBeenCalledWith(
    "/v1/admin/catalog/campaigns/tema_uji",
    expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({
        campaign: {
          title: campaign.title,
          body: campaign.body,
          frameIds: ["frame_902"],
          start: campaign.start,
          end: campaign.end,
        },
      }),
    }),
  );
});
