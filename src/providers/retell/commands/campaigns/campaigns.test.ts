import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { ReadStream } from "fs";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as retellClient from "../../services/retell-client";
import * as outputFormatter from "../../services/output-formatter";
import {
  createCampaignCommand,
  deleteCampaignCommand,
  duplicateCampaignCommand,
  getCampaignCommand,
  launchCampaignCommand,
  listCampaignsCommand,
  parseLaunchTime,
  pauseCampaignCommand,
  purchaseCampaignNumbersCommand,
  resumeCampaignCommand,
  stopCampaignCommand,
  updateCampaignCommand,
  uploadAndLaunchCampaignCommand,
  validateCampaignCommand,
} from "./campaigns";

vi.mock("../../services/retell-client");
vi.mock("../../services/output-formatter", async () => {
  const actual = await vi.importActual("../../services/output-formatter");
  return {
    ...actual,
    outputJson: vi.fn(),
    outputSuccess: vi.fn(),
    handleSdkError: vi.fn(),
  };
});

const dir = mkdtempSync(join(tmpdir(), "vac-campaigns-"));
const bodyFile = join(dir, "campaign.json");
const csvFile = join(dir, "contacts.csv");
writeFileSync(bodyFile, JSON.stringify({ name: "Renewals" }));
writeFileSync(csvFile, "phone_number\n+14155550100\n");

afterAll(() => rmSync(dir, { recursive: true, force: true }));

function expectValidationError() {
  expect(outputFormatter.handleSdkError).toHaveBeenCalledWith(
    expect.objectContaining({ name: "ValidationError" }),
  );
}

describe("campaign commands", () => {
  const campaign = { campaign_id: "camp_1", name: "Renewals", status: "draft" };
  let client: { campaign: Record<string, ReturnType<typeof vi.fn>> };

  beforeEach(() => {
    vi.clearAllMocks();
    client = {
      campaign: {
        list: vi.fn().mockResolvedValue({
          items: [campaign],
          has_more: true,
          pagination_key: "next",
        }),
        get: vi.fn().mockResolvedValue(campaign),
        create: vi.fn().mockResolvedValue(campaign),
        update: vi.fn().mockResolvedValue(campaign),
        delete: vi.fn().mockResolvedValue(undefined),
        duplicate: vi.fn().mockResolvedValue(campaign),
        validate: vi.fn().mockResolvedValue({ problems: [] }),
        launch: vi.fn().mockResolvedValue(campaign),
        uploadAndLaunch: vi.fn().mockResolvedValue(campaign),
        pause: vi.fn().mockResolvedValue(campaign),
        resume: vi.fn().mockResolvedValue(campaign),
        stop: vi.fn().mockResolvedValue(campaign),
        purchaseNumbers: vi.fn().mockResolvedValue(campaign),
      },
    };
    vi.mocked(retellClient.getRetellClient).mockReturnValue(client as never);
  });

  it("lists with paging, search, and filter flags", async () => {
    await listCampaignsCommand({
      limit: "10",
      paginationKey: "prev",
      sortOrder: "ascending",
      search: "Renew",
      filter: '{"status":{"op":"in","type":"enum","value":["running"]}}',
      fields: "campaign_id,status",
    });

    expect(client.campaign.list).toHaveBeenCalledWith({
      limit: 10,
      pagination_key: "prev",
      sort_order: "ascending",
      search_query: "Renew",
      filter_criteria: {
        status: { op: "in", type: "enum", value: ["running"] },
      },
    });
    expect(outputFormatter.outputJson).toHaveBeenCalledWith({
      items: [{ campaign_id: "camp_1", status: "draft" }],
      has_more: true,
      pagination_key: "next",
    });
  });

  it("rejects an unknown --sort-order before calling Retell", async () => {
    await listCampaignsCommand({ sortOrder: "newest" });
    expectValidationError();
    expect(client.campaign.list).not.toHaveBeenCalled();
  });

  it("rejects a --filter that is not an object", async () => {
    await listCampaignsCommand({ filter: "[1]" });
    expectValidationError();
    expect(client.campaign.list).not.toHaveBeenCalled();
  });

  it("gets one campaign", async () => {
    await getCampaignCommand("camp_1", {});
    expect(client.campaign.get).toHaveBeenCalledWith("camp_1");
    expect(outputFormatter.outputJson).toHaveBeenCalledWith(campaign);
  });

  it("creates and updates from a JSON body file", async () => {
    await createCampaignCommand({ file: bodyFile });
    await updateCampaignCommand("camp_1", { file: bodyFile });

    expect(client.campaign.create).toHaveBeenCalledWith({ name: "Renewals" });
    expect(client.campaign.update).toHaveBeenCalledWith("camp_1", {
      name: "Renewals",
    });
  });

  it("reports a missing body file", async () => {
    await createCampaignCommand({ file: join(dir, "missing.json") });
    expectValidationError();
    expect(client.campaign.create).not.toHaveBeenCalled();
  });

  it("deletes and reports the deleted id", async () => {
    await deleteCampaignCommand("camp_1");
    expect(client.campaign.delete).toHaveBeenCalledWith("camp_1");
    expect(outputFormatter.outputSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ campaign_id: "camp_1", operation: "delete" }),
    );
  });

  it("duplicates with and without --mode", async () => {
    await duplicateCampaignCommand("camp_1", {});
    await duplicateCampaignCommand("camp_1", {
      mode: "settings_and_uncontacted_contacts",
    });

    expect(client.campaign.duplicate).toHaveBeenNthCalledWith(1, "camp_1", {});
    expect(client.campaign.duplicate).toHaveBeenNthCalledWith(2, "camp_1", {
      mode: "settings_and_uncontacted_contacts",
    });
  });

  it("rejects an unknown --mode", async () => {
    await duplicateCampaignCommand("camp_1", { mode: "everything" });
    expectValidationError();
    expect(client.campaign.duplicate).not.toHaveBeenCalled();
  });

  it("validates without launching", async () => {
    await validateCampaignCommand("camp_1");
    expect(client.campaign.validate).toHaveBeenCalledWith("camp_1");
    expect(client.campaign.launch).not.toHaveBeenCalled();
  });

  it("launches now without --at", async () => {
    await launchCampaignCommand("camp_1", {});
    expect(client.campaign.launch).toHaveBeenCalledWith("camp_1", {
      schedule_type: "now",
    });
  });

  it("schedules a launch from ISO or millisecond --at", async () => {
    await launchCampaignCommand("camp_1", { at: "2027-01-05T15:00:00Z" });
    await launchCampaignCommand("camp_1", { at: "1799161200000" });

    const scheduled = {
      schedule_type: "scheduled",
      schedule_timestamp: 1799161200000,
    };
    expect(client.campaign.launch).toHaveBeenNthCalledWith(
      1,
      "camp_1",
      scheduled,
    );
    expect(client.campaign.launch).toHaveBeenNthCalledWith(
      2,
      "camp_1",
      scheduled,
    );
  });

  it("rejects an unreadable --at", async () => {
    await launchCampaignCommand("camp_1", { at: "next tuesday" });
    expectValidationError();
    expect(client.campaign.launch).not.toHaveBeenCalled();
    expect(() => parseLaunchTime("")).toThrow(/Unix milliseconds/);
  });

  it("uploads the CSV as a stream with the campaign body", async () => {
    await uploadAndLaunchCampaignCommand({ file: bodyFile, csv: csvFile });

    const [params] = client.campaign.uploadAndLaunch.mock.calls[0];
    expect(params.campaign).toEqual({ name: "Renewals" });
    expect(params.file).toBeInstanceOf(ReadStream);
    expect(params.file.path).toBe(csvFile);
    await new Promise((resolve) =>
      params.file.destroy().once("close", resolve),
    );
  });

  it("rejects a missing --csv before uploading", async () => {
    await uploadAndLaunchCampaignCommand({
      file: bodyFile,
      csv: join(dir, "missing.csv"),
    });
    expectValidationError();
    expect(client.campaign.uploadAndLaunch).not.toHaveBeenCalled();
  });

  it("pauses, resumes, and stops by id", async () => {
    await pauseCampaignCommand("camp_1");
    await resumeCampaignCommand("camp_1");
    await stopCampaignCommand("camp_1");

    expect(client.campaign.pause).toHaveBeenCalledWith("camp_1");
    expect(client.campaign.resume).toHaveBeenCalledWith("camp_1");
    expect(client.campaign.stop).toHaveBeenCalledWith("camp_1");
  });

  it("purchases numbers from a supported provider only", async () => {
    await purchaseCampaignNumbersCommand("camp_1", {
      numberProvider: "telnyx",
    });
    expect(client.campaign.purchaseNumbers).toHaveBeenCalledWith("camp_1", {
      number_provider: "telnyx",
    });

    await purchaseCampaignNumbersCommand("camp_1", {
      numberProvider: "bandwidth",
    });
    expectValidationError();
    expect(client.campaign.purchaseNumbers).toHaveBeenCalledTimes(1);
  });

  it("delegates SDK errors", async () => {
    const error = new Error("409 conflict");
    client.campaign.delete.mockRejectedValueOnce(error);

    await deleteCampaignCommand("camp_1");

    expect(outputFormatter.handleSdkError).toHaveBeenCalledWith(error);
    expect(outputFormatter.outputSuccess).not.toHaveBeenCalled();
  });
});
