import { beforeEach, describe, expect, it, vi } from "vitest";
import * as retellClient from "../../services/retell-client";
import * as outputFormatter from "../../services/output-formatter";
import { recordChatMessageCommand } from "./record-message";

vi.mock("../../services/retell-client");
vi.mock("../../services/output-formatter", async () => {
  const actual = await vi.importActual("../../services/output-formatter");
  return {
    ...actual,
    outputJson: vi.fn(),
    handleSdkError: vi.fn(),
  };
});

describe("recordChatMessageCommand", () => {
  const response = { message_id: "msg_1", created_timestamp: 1 };
  const recordMessage = vi.fn().mockResolvedValue(response);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(retellClient.getRetellClient).mockReturnValue({
      chat: { recordMessage },
    } as never);
  });

  it("records a transfer-target message without automatic retries", async () => {
    await recordChatMessageCommand("chat_1", {
      role: "transfer_target",
      message: "Hi, this is Sam.",
      idempotencyKey: "msg-001",
      transferTargetName: "Sam",
    });

    expect(recordMessage).toHaveBeenCalledWith(
      "chat_1",
      {
        role: "transfer_target",
        message: "Hi, this is Sam.",
        idempotency_key: "msg-001",
        metadata: { transfer_target_name: "Sam" },
      },
      { maxRetries: 0 },
    );
    expect(outputFormatter.outputJson).toHaveBeenCalledWith(response);
  });

  it("records a user message with no metadata", async () => {
    await recordChatMessageCommand("chat_1", {
      role: "user",
      message: "Thanks",
      idempotencyKey: "msg-002",
    });

    expect(recordMessage).toHaveBeenCalledWith(
      "chat_1",
      { role: "user", message: "Thanks", idempotency_key: "msg-002" },
      { maxRetries: 0 },
    );
  });

  it.each([
    [{ role: "agent", message: "x", idempotencyKey: "k" }],
    [{ role: "user", message: "", idempotencyKey: "k" }],
    [{ role: "user", message: "x", idempotencyKey: " " }],
    [
      {
        role: "user",
        message: "x",
        idempotencyKey: "k",
        transferTargetName: "Sam",
      },
    ],
  ])("rejects invalid flags before calling Retell: %j", async (options) => {
    await recordChatMessageCommand("chat_1", options);

    expect(recordMessage).not.toHaveBeenCalled();
    expect(outputFormatter.handleSdkError).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ValidationError" }),
    );
  });
});
