/**
 * Unit tests for phone numbers list command
 *
 * Tests listing, formatting, and field filtering.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { listPhoneNumbersCommand } from "./list";
import * as retellClient from "../../services/retell-client";
import * as outputFormatter from "../../services/output-formatter";

// Mock dependencies
vi.mock("../../services/retell-client");
vi.mock("../../services/output-formatter", async () => {
  const actual = await vi.importActual("../../services/output-formatter");
  return {
    ...actual,
    outputJson: vi.fn(),
    handleSdkError: vi.fn(),
    filterFields: vi.fn((data, _fields) => data),
  };
});

describe("listPhoneNumbersCommand", () => {
  let mockClient: any;

  const mockPhoneNumbers = [
    {
      phone_number: "+14157774444",
      phone_number_pretty: "(415) 777-4444",
      phone_number_type: "twilio",
      nickname: "Support Line",
      inbound_agents: [{ agent_id: "agent_123", weight: 1 }],
      outbound_agents: [{ agent_id: "agent_456", weight: 1 }],
      extra_field: "ignored",
    },
    {
      phone_number: "+14157775555",
      phone_number_pretty: "(415) 777-5555",
      phone_number_type: "custom",
      nickname: null,
      inbound_agents: null,
      outbound_agents: null,
      extra_field: "also ignored",
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();

    mockClient = {
      phoneNumber: {
        search: vi.fn().mockResolvedValue({
          items: mockPhoneNumbers,
          has_more: true,
          pagination_key: "next_page",
        }),
      },
    };

    vi.mocked(retellClient.getRetellClient).mockReturnValue(mockClient);
  });

  describe("successful listing", () => {
    it("should list phone numbers with formatted output", async () => {
      await listPhoneNumbersCommand();

      expect(mockClient.phoneNumber.search).toHaveBeenCalledWith({});
      expect(outputFormatter.outputJson).toHaveBeenCalledWith({
        items: [
          {
            phone_number: "+14157774444",
            phone_number_pretty: "(415) 777-4444",
            phone_number_type: "twilio",
            nickname: "Support Line",
            inbound_agents: [{ agent_id: "agent_123", weight: 1 }],
            outbound_agents: [{ agent_id: "agent_456", weight: 1 }],
          },
          {
            phone_number: "+14157775555",
            phone_number_pretty: "(415) 777-5555",
            phone_number_type: "custom",
            nickname: null,
            inbound_agents: [],
            outbound_agents: [],
          },
        ],
        has_more: true,
        pagination_key: "next_page",
      });
    });

    it("should handle empty phone numbers list", async () => {
      mockClient.phoneNumber.search.mockResolvedValue({ items: [] });

      await listPhoneNumbersCommand();

      expect(outputFormatter.outputJson).toHaveBeenCalledWith({ items: [] });
    });
  });

  describe("field filtering", () => {
    it("should apply field filtering when --fields is specified", async () => {
      await listPhoneNumbersCommand({ fields: "phone_number,nickname" });

      expect(outputFormatter.filterFields).toHaveBeenCalledWith(
        expect.any(Array),
        ["phone_number", "nickname"],
      );
    });

    it("passes pagination options to the SDK", async () => {
      await listPhoneNumbersCommand({
        limit: "25",
        paginationKey: "cursor",
        sortOrder: "descending",
      });

      expect(mockClient.phoneNumber.search).toHaveBeenCalledWith({
        limit: 25,
        pagination_key: "cursor",
        sort_order: "descending",
      });
    });

    it("sends --filter as filter_criteria", async () => {
      await listPhoneNumbersCommand({
        filter: '{"query":"415","inbound_agents":[{"agent_id":"agent_1"}]}',
      });

      expect(mockClient.phoneNumber.search).toHaveBeenCalledWith({
        filter_criteria: {
          query: "415",
          inbound_agents: [{ agent_id: "agent_1" }],
        },
      });
    });

    it("rejects a --filter that is not an object", async () => {
      await listPhoneNumbersCommand({ filter: '"415"' });

      expect(mockClient.phoneNumber.search).not.toHaveBeenCalled();
      expect(outputFormatter.handleSdkError).toHaveBeenCalledWith(
        expect.objectContaining({ name: "ValidationError" }),
      );
    });
  });

  describe("error handling", () => {
    it("should handle API errors via handleSdkError", async () => {
      const apiError = new Error("API Error");
      mockClient.phoneNumber.search.mockRejectedValue(apiError);

      await listPhoneNumbersCommand();

      expect(outputFormatter.handleSdkError).toHaveBeenCalledWith(apiError);
    });

    it("rejects invalid sort order before calling the SDK", async () => {
      await listPhoneNumbersCommand({ sortOrder: "newest" });

      expect(mockClient.phoneNumber.search).not.toHaveBeenCalled();
      expect(outputFormatter.handleSdkError).toHaveBeenCalledWith(
        expect.objectContaining({ name: "ValidationError" }),
      );
    });

    it("rejects non-positive or fractional limits before calling the SDK", async () => {
      await listPhoneNumbersCommand({ limit: "0" });
      await listPhoneNumbersCommand({ limit: "1.5" });

      expect(mockClient.phoneNumber.search).not.toHaveBeenCalled();
      expect(outputFormatter.handleSdkError).toHaveBeenCalledTimes(2);
    });
  });
});
