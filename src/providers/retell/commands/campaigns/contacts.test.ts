import { beforeEach, describe, expect, it, vi } from "vitest";
import * as retellClient from "../../services/retell-client";
import * as outputFormatter from "../../services/output-formatter";
import {
  getCampaignContactCommand,
  listCampaignContactsCommand,
  stopCampaignContactCommand,
} from "./contacts";

vi.mock("../../services/retell-client");
vi.mock("../../services/output-formatter", async () => {
  const actual = await vi.importActual("../../services/output-formatter");
  return {
    ...actual,
    outputJson: vi.fn(),
    handleSdkError: vi.fn(),
  };
});

describe("campaign contact commands", () => {
  const contact = {
    campaign_contact_id: "cc_1",
    stage: "enrolled",
    phone_number: "+14155550100",
  };
  let client: { campaignContact: Record<string, ReturnType<typeof vi.fn>> };

  beforeEach(() => {
    vi.clearAllMocks();
    client = {
      campaignContact: {
        list: vi.fn().mockResolvedValue({
          items: [contact],
          has_more: false,
          total: 1,
        }),
        get: vi.fn().mockResolvedValue(contact),
        stop: vi.fn().mockResolvedValue({ ...contact, stage: "stopped" }),
      },
    };
    vi.mocked(retellClient.getRetellClient).mockReturnValue(client as never);
  });

  it("lists a campaign's contacts and keeps the total", async () => {
    await listCampaignContactsCommand("camp_1", {
      limit: "25",
      sortOrder: "desc",
      filter: '{"stage":{"op":"in","type":"enum","value":["enrolled"]}}',
      fields: "campaign_contact_id,stage",
    });

    expect(client.campaignContact.list).toHaveBeenCalledWith("camp_1", {
      limit: 25,
      sort_order: "desc",
      filter_criteria: {
        stage: { op: "in", type: "enum", value: ["enrolled"] },
      },
    });
    expect(outputFormatter.outputJson).toHaveBeenCalledWith({
      items: [{ campaign_contact_id: "cc_1", stage: "enrolled" }],
      has_more: false,
      total: 1,
    });
  });

  it("rejects the campaign sort words, which contacts do not use", async () => {
    await listCampaignContactsCommand("camp_1", { sortOrder: "descending" });

    expect(outputFormatter.handleSdkError).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ValidationError" }),
    );
    expect(client.campaignContact.list).not.toHaveBeenCalled();
  });

  it("gets one contact with its campaign id", async () => {
    await getCampaignContactCommand("cc_1", { campaignId: "camp_1" });
    expect(client.campaignContact.get).toHaveBeenCalledWith("cc_1", {
      campaign_id: "camp_1",
    });
    expect(outputFormatter.outputJson).toHaveBeenCalledWith(contact);
  });

  it("stops one contact with its campaign id", async () => {
    await stopCampaignContactCommand("cc_1", { campaignId: "camp_1" });
    expect(client.campaignContact.stop).toHaveBeenCalledWith("cc_1", {
      campaign_id: "camp_1",
    });
  });
});
