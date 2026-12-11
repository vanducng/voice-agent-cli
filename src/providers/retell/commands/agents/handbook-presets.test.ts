import { beforeEach, describe, expect, it, vi } from "vitest";
import * as retellClient from "../../services/retell-client";
import * as outputFormatter from "../../services/output-formatter";
import { handbookPresetsCommand } from "./handbook-presets";

vi.mock("../../services/retell-client");
vi.mock("../../services/output-formatter", async () => {
  const actual = await vi.importActual("../../services/output-formatter");
  return {
    ...actual,
    outputJson: vi.fn(),
    handleSdkError: vi.fn(),
  };
});

describe("handbookPresetsCommand", () => {
  const getHandbookPresets = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(retellClient.getRetellClient).mockReturnValue({
      agent: { getHandbookPresets },
    } as never);
  });

  it("prints the presets Retell returns", async () => {
    const presets = { ai_disclosure: "Say you are an AI.", conversational: "" };
    getHandbookPresets.mockResolvedValueOnce(presets);

    await handbookPresetsCommand();

    expect(getHandbookPresets).toHaveBeenCalledWith();
    expect(outputFormatter.outputJson).toHaveBeenCalledWith(presets);
  });

  it("delegates SDK errors", async () => {
    const error = new Error("401");
    getHandbookPresets.mockRejectedValueOnce(error);

    await handbookPresetsCommand();

    expect(outputFormatter.handleSdkError).toHaveBeenCalledWith(error);
  });
});
