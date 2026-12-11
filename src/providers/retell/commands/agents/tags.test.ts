import { beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, unlinkSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { assignAgentTagCommand, getAgentTagsCommand } from "./tags";
import * as retellClient from "../../services/retell-client";
import * as outputFormatter from "../../services/output-formatter";

vi.mock("../../services/retell-client");
vi.mock("../../services/output-formatter", async () => {
  const actual = await vi.importActual("../../services/output-formatter");
  return {
    ...actual,
    outputError: vi.fn(),
    outputJson: vi.fn(),
    outputSuccess: vi.fn(),
    handleSdkError: vi.fn(),
  };
});

describe("agent tag commands", () => {
  const root = {
    agent_id: "agent_1",
    tags: {
      prod: { version: 2, dynamic_variables: { region: "us" } },
      staging: { version: 3, dynamic_variables: { region: "ca" } },
    },
  };
  let client: any;

  function response(data: unknown, etag = '"1"') {
    return {
      withResponse: vi.fn().mockResolvedValue({
        data,
        response: { headers: { get: vi.fn().mockReturnValue(etag) } },
      }),
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    client = {
      agent: {
        getRoot: vi.fn().mockReturnValue(response(root)),
        updateRoot: vi.fn().mockResolvedValue({}),
        listVersions: vi.fn().mockResolvedValue({
          items: [
            { version: 0, is_published: true },
            { version: 2, is_published: true },
            { version: 3, is_published: false },
          ],
          has_more: false,
        }),
      },
    };
    vi.mocked(retellClient.getRetellClient).mockReturnValue(client);
  });

  it("reads one tag version", async () => {
    await getAgentTagsCommand("agent_1", "prod");

    expect(outputFormatter.outputJson).toHaveBeenCalledWith({
      agent_id: "agent_1",
      tag: "prod",
      version: 2,
      dynamic_variables: { region: "us" },
    });
  });

  it("previews an assignment without patching", async () => {
    await assignAgentTagCommand("agent_1", "staging", {
      agentVersion: "3",
      dryRun: true,
    });

    expect(client.agent.updateRoot).not.toHaveBeenCalled();
    expect(outputFormatter.outputSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        dry_run: true,
        tag: "staging",
        previous_version: 3,
        version: 3,
      }),
    );
  });

  it("accepts version zero", async () => {
    await assignAgentTagCommand("agent_1", "prod", {
      agentVersion: "0",
      dryRun: true,
    });

    expect(outputFormatter.outputSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ dry_run: true, tag: "prod", version: 0 }),
    );
  });

  it("preserves every tag and dynamic variable while assigning", async () => {
    client.agent.getRoot
      .mockReturnValueOnce(response(root))
      .mockReturnValueOnce(
        response({
          ...root,
          tags: { ...root.tags, prod: { ...root.tags.prod, version: 3 } },
        }),
      );

    await assignAgentTagCommand("agent_1", "prod", { agentVersion: "3" });

    expect(client.agent.getRoot).toHaveBeenCalledTimes(2);
    expect(client.agent.updateRoot).toHaveBeenCalledWith("agent_1", {
      tags: {
        prod: { version: 3, dynamic_variables: { region: "us" } },
        staging: { version: 3, dynamic_variables: { region: "ca" } },
      },
      "If-Match": '"1"',
    });
    expect(outputFormatter.outputSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ dry_run: false, tag: "prod", version: 3 }),
    );
  });

  it("retries against the latest tag map after a concurrent update", async () => {
    const concurrent = {
      ...root,
      tags: {
        ...root.tags,
        staging: { version: 2, dynamic_variables: { region: "mx" } },
      },
    };
    const verified = {
      ...concurrent,
      tags: {
        ...concurrent.tags,
        prod: { ...concurrent.tags.prod, version: 3 },
      },
    };
    client.agent.getRoot
      .mockReturnValueOnce(response(root, '"1"'))
      .mockReturnValueOnce(response(concurrent, '"2"'))
      .mockReturnValueOnce(response(verified, '"3"'));
    client.agent.updateRoot
      .mockRejectedValueOnce({ status: 412 })
      .mockResolvedValueOnce({});

    await assignAgentTagCommand("agent_1", "prod", { agentVersion: "3" });

    expect(client.agent.updateRoot).toHaveBeenNthCalledWith(2, "agent_1", {
      tags: {
        prod: { version: 3, dynamic_variables: { region: "us" } },
        staging: { version: 2, dynamic_variables: { region: "mx" } },
      },
      "If-Match": '"2"',
    });
  });

  it("fails when the final read does not confirm the assignment", async () => {
    vi.mocked(outputFormatter.outputError).mockImplementationOnce(() => {
      throw new Error("reported");
    });

    await assignAgentTagCommand("agent_1", "prod", { agentVersion: "3" });

    expect(client.agent.getRoot).toHaveBeenCalledTimes(2);
    expect(outputFormatter.outputError).toHaveBeenCalledWith(
      "Retell did not assign tag 'prod' to version 3",
      "VERIFICATION_ERROR",
      expect.objectContaining({ retryable: true }),
    );
    expect(outputFormatter.outputSuccess).not.toHaveBeenCalled();
  });

  it("rejects unknown tags before patching", async () => {
    await assignAgentTagCommand("agent_1", "production", {
      agentVersion: "3",
    });

    expect(client.agent.updateRoot).not.toHaveBeenCalled();
    expect(outputFormatter.handleSdkError).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ValidationError" }),
    );
  });

  it("rejects unknown versions before reading or patching tags", async () => {
    await assignAgentTagCommand("agent_1", "prod", { agentVersion: "99" });

    expect(client.agent.getRoot).not.toHaveBeenCalled();
    expect(client.agent.updateRoot).not.toHaveBeenCalled();
    expect(outputFormatter.handleSdkError).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ValidationError" }),
    );
  });

  it("finds a version on a later page before assigning", async () => {
    client.agent.listVersions
      .mockResolvedValueOnce({
        items: [{ version: 2, is_published: true }],
        has_more: true,
        pagination_key: "page-2",
      })
      .mockResolvedValueOnce({
        items: [{ version: 3, is_published: false }],
        has_more: false,
      });

    await assignAgentTagCommand("agent_1", "prod", {
      agentVersion: "3",
      dryRun: true,
    });

    expect(client.agent.listVersions).toHaveBeenNthCalledWith(2, "agent_1", {
      limit: 1000,
      pagination_key: "page-2",
    });
    expect(outputFormatter.outputSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ dry_run: true, version: 3 }),
    );
  });

  it("masks secret-looking dynamic variables when reading a tag", async () => {
    client.agent.getRoot.mockReturnValue(
      response({
        ...root,
        tags: {
          ...root.tags,
          staging: {
            version: 3,
            dynamic_variables: {
              service__base_url: "https://staging.example.com",
              service__api_key: "live-secret",
            },
          },
        },
      }),
    );

    await getAgentTagsCommand("agent_1", "staging");

    expect(outputFormatter.outputJson).toHaveBeenCalledWith({
      agent_id: "agent_1",
      tag: "staging",
      version: 3,
      dynamic_variables: {
        service__base_url: "https://staging.example.com",
        service__api_key: "***",
      },
    });
  });

  it("dry-run shows masked current and merged variables without patching", async () => {
    client.agent.getRoot.mockReturnValue(
      response({
        ...root,
        tags: {
          ...root.tags,
          staging: {
            version: 3,
            dynamic_variables: {
              region: "ca",
              service__api_key: "live-secret",
            },
          },
        },
      }),
    );

    await assignAgentTagCommand("agent_1", "staging", {
      dynamicVariables: JSON.stringify({
        service__base_url: "https://old.example.com",
      }),
      set: ["service__base_url=https://staging.example.com"],
      dryRun: true,
    });

    expect(client.agent.listVersions).not.toHaveBeenCalled();
    expect(client.agent.updateRoot).not.toHaveBeenCalled();
    expect(outputFormatter.outputSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        dry_run: true,
        previous_version: 3,
        version: 3,
        dynamic_variables: {
          mode: "merge",
          current: { region: "ca", service__api_key: "***" },
          next: {
            region: "ca",
            service__api_key: "***",
            service__base_url: "https://staging.example.com",
          },
        },
      }),
    );
  });

  it("merges variables into the selected tag and sends the real values", async () => {
    const variablesFile = join(
      tmpdir(),
      `voice-agent-cli-tag-assign-${process.pid}.json`,
    );
    writeFileSync(
      variablesFile,
      JSON.stringify({ service__base_url: "https://staging.example.com" }),
    );
    client.agent.getRoot
      .mockReturnValueOnce(response(root))
      .mockReturnValueOnce(
        response({
          ...root,
          tags: {
            ...root.tags,
            staging: {
              version: 3,
              dynamic_variables: {
                region: "ca",
                service__base_url: "https://staging.example.com",
              },
            },
          },
        }),
      );

    try {
      await assignAgentTagCommand("agent_1", "staging", {
        dynamicVariablesFile: variablesFile,
      });
    } finally {
      if (existsSync(variablesFile)) unlinkSync(variablesFile);
    }

    expect(client.agent.updateRoot).toHaveBeenCalledWith("agent_1", {
      tags: {
        prod: { version: 2, dynamic_variables: { region: "us" } },
        staging: {
          version: 3,
          dynamic_variables: {
            region: "ca",
            service__base_url: "https://staging.example.com",
          },
        },
      },
      "If-Match": '"1"',
    });
    expect(outputFormatter.outputSuccess).toHaveBeenCalledWith(
      expect.objectContaining({
        dry_run: false,
        message: "Agent tag variables updated",
        dynamic_variables: expect.objectContaining({ mode: "merge" }),
      }),
    );
  });

  it("replaces only the selected tag's variables", async () => {
    client.agent.getRoot
      .mockReturnValueOnce(response(root))
      .mockReturnValueOnce(
        response({
          ...root,
          tags: {
            ...root.tags,
            prod: {
              version: 2,
              dynamic_variables: {
                service__base_url: "https://prod.example.com",
              },
            },
          },
        }),
      );

    await assignAgentTagCommand("agent_1", "prod", {
      replace: true,
      set: ["service__base_url=https://prod.example.com"],
    });

    expect(client.agent.updateRoot).toHaveBeenCalledWith("agent_1", {
      tags: {
        prod: {
          version: 2,
          dynamic_variables: {
            service__base_url: "https://prod.example.com",
          },
        },
        staging: { version: 3, dynamic_variables: { region: "ca" } },
      },
      "If-Match": '"1"',
    });
  });

  it("masks secret values in the variable update result", async () => {
    const verified = {
      ...root,
      tags: {
        ...root.tags,
        staging: {
          version: 3,
          dynamic_variables: {
            region: "ca",
            service__api_key: "rotated-secret",
          },
        },
      },
    };
    client.agent.getRoot
      .mockReturnValueOnce(response(root))
      .mockReturnValueOnce(response(verified));

    await assignAgentTagCommand("agent_1", "staging", {
      set: ["service__api_key=rotated-secret"],
    });

    const payload = vi.mocked(outputFormatter.outputSuccess).mock.calls[0][0];
    expect(JSON.stringify(payload)).not.toContain("rotated-secret");
    expect(payload).toEqual(
      expect.objectContaining({
        dynamic_variables: {
          mode: "merge",
          current: { region: "ca" },
          next: { region: "ca", service__api_key: "***" },
        },
      }),
    );
    expect(
      client.agent.updateRoot.mock.calls[0][1].tags.staging.dynamic_variables,
    ).toEqual({ region: "ca", service__api_key: "rotated-secret" });
  });
});
