import Retell from "retell-sdk";
import type { Command } from "commander";
import { describe, expect, it } from "vitest";
import { createProgram } from "../../cli";

type Coverage = string | { notExposed: string };

const BEFORE_CLI =
  "Not exposed by vac yet; add a command when there is a use for it.";

// A new SDK method fails this test until it is mapped to a command or listed here on purpose.
const COVERAGE: Record<string, Coverage> = {
  "agent.create": "retell agents create",
  "agent.retrieve": "retell agent get",
  "agent.update": "retell agent update",
  "agent.list": "retell agents list",
  "agent.delete": "retell agents delete",
  "agent.createVersion": "retell agents create-version",
  "agent.deleteVersion": "retell agents delete-version",
  "agent.getHandbookPresets": "retell agents handbook-presets",
  "agent.getRoot": "retell agents tags get",
  "agent.listVersions": "retell agents versions",
  "agent.publish": "retell agents publish",
  "agent.repair": { notExposed: BEFORE_CLI },
  "agent.updateRoot": "retell agents tags assign",
  "app.create": { notExposed: BEFORE_CLI },
  "app.update": { notExposed: BEFORE_CLI },
  "app.list": { notExposed: BEFORE_CLI },
  "app.delete": { notExposed: BEFORE_CLI },
  "app.get": { notExposed: BEFORE_CLI },
  "app.getToolSchema": { notExposed: BEFORE_CLI },
  "app.listTemplates": { notExposed: BEFORE_CLI },
  "app.listUsages": { notExposed: BEFORE_CLI },
  "app.testAuth": { notExposed: BEFORE_CLI },
  "asset.create": { notExposed: BEFORE_CLI },
  "batchCall.createBatchCall": "retell batch-calls create",
  "call.retrieve": "retell transcripts get",
  "call.update": "retell calls update",
  "call.list": "retell transcripts list",
  "call.delete": "retell calls delete",
  "call.createPhoneCall": "retell calls create-phone",
  "call.createWebCall": "retell calls create-web",
  "call.listenLive": { notExposed: BEFORE_CLI },
  "call.registerPhoneCall": "retell calls register-phone",
  "call.rerunAnalysis": "retell calls rerun-analysis",
  "call.stop": "retell calls stop",
  "call.takeOverLive": { notExposed: BEFORE_CLI },
  "call.updateLive": "retell calls update-live",
  "campaign.create": "retell campaigns create",
  "campaign.update": "retell campaigns update",
  "campaign.list": "retell campaigns list",
  "campaign.delete": "retell campaigns delete",
  "campaign.duplicate": "retell campaigns duplicate",
  "campaign.get": "retell campaigns get",
  "campaign.launch": "retell campaigns launch",
  "campaign.pause": "retell campaigns pause",
  "campaign.purchaseNumbers": "retell campaigns purchase-numbers",
  "campaign.resume": "retell campaigns resume",
  "campaign.stop": "retell campaigns stop",
  "campaign.uploadAndLaunch": "retell campaigns upload-and-launch",
  "campaign.validate": "retell campaigns validate",
  "campaignContact.list": "retell campaigns contacts list",
  "campaignContact.get": "retell campaigns contacts get",
  "campaignContact.stop": "retell campaigns contacts stop",
  "chat.create": "retell chats create",
  "chat.retrieve": "retell chats get",
  "chat.update": "retell chats update",
  "chat.list": "retell chats list",
  "chat.delete": "retell chats delete",
  "chat.createChatCompletion": "retell chats complete",
  "chat.createSMSChat": "retell chats sms",
  "chat.end": "retell chats end",
  "chat.recordMessage": "retell chats record-message",
  "chat.rerunAnalysis": "retell chats rerun-analysis",
  "chatAgent.create": "retell chat-agents create",
  "chatAgent.retrieve": "retell chat-agents get",
  "chatAgent.update": "retell chat-agents update",
  "chatAgent.list": "retell chat-agents list",
  "chatAgent.delete": "retell chat-agents delete",
  "chatAgent.createVersion": "retell chat-agents create-version",
  "chatAgent.deleteVersion": "retell chat-agents delete-version",
  "chatAgent.publish": "retell chat-agents publish",
  "concurrency.retrieve": "retell concurrency get",
  "contact.create": { notExposed: BEFORE_CLI },
  "contact.update": { notExposed: BEFORE_CLI },
  "contact.list": { notExposed: BEFORE_CLI },
  "contact.delete": { notExposed: BEFORE_CLI },
  "contact.backfillAnalysisData": { notExposed: BEFORE_CLI },
  "contact.createImport": { notExposed: BEFORE_CLI },
  "contact.get": { notExposed: BEFORE_CLI },
  "contact.getBackfillJobStatus": { notExposed: BEFORE_CLI },
  "contact.getByPhone": { notExposed: BEFORE_CLI },
  "contact.listConversations": { notExposed: BEFORE_CLI },
  "contact.uploadImportFile": { notExposed: BEFORE_CLI },
  "conversationFlow.create": "retell flows create",
  "conversationFlow.retrieve": "retell flows get",
  "conversationFlow.update": "retell flows update",
  "conversationFlow.list": "retell flows list",
  "conversationFlow.delete": "retell flows delete",
  "conversationFlowComponent.create": "retell flow-components create",
  "conversationFlowComponent.retrieve": "retell flow-components get",
  "conversationFlowComponent.update": "retell flow-components update",
  "conversationFlowComponent.list": "retell flow-components list",
  "conversationFlowComponent.delete": "retell flow-components delete",
  "crm.getConfig": { notExposed: BEFORE_CLI },
  "crm.getSchema": { notExposed: BEFORE_CLI },
  "crm.getSyncJobStatus": { notExposed: BEFORE_CLI },
  "crm.runSyncJob": { notExposed: BEFORE_CLI },
  "crm.updateConfig": { notExposed: BEFORE_CLI },
  "exportRequest.list": "retell exports list",
  "identity.retrieve": { notExposed: BEFORE_CLI },
  "knowledgeBase.create": "retell kb create",
  "knowledgeBase.retrieve": "retell kb get",
  "knowledgeBase.list": "retell kb list",
  "knowledgeBase.delete": "retell kb delete",
  "knowledgeBase.addSources": "retell kb sources add",
  "knowledgeBase.deleteSource": "retell kb sources delete",
  "knowledgeBase.refresh": { notExposed: BEFORE_CLI },
  "llm.create": "retell llms create",
  "llm.retrieve": "retell llms get",
  "llm.update": "retell llms update",
  "llm.list": "retell llms list",
  "llm.delete": "retell llms delete",
  "mcpTool.getMcpTools": "retell agents mcp-tools",
  "phoneNumber.create": "retell phone-numbers create",
  "phoneNumber.retrieve": "retell phone-numbers get",
  "phoneNumber.update": "retell phone-numbers update",
  "phoneNumber.list": {
    notExposed:
      "phone-numbers list calls phoneNumber.search, which takes the same paging plus filters.",
  },
  "phoneNumber.delete": "retell phone-numbers delete",
  "phoneNumber.import": "retell phone-numbers import",
  "phoneNumber.search": "retell phone-numbers list",
  "playground.completion": "retell playground complete",
  "tests.createBatchTest": "retell tests batch create",
  "tests.createTestCaseDefinition": "retell tests cases create",
  "tests.deleteTestCaseDefinition": "retell tests cases delete",
  "tests.getBatchTest": "retell tests batch get",
  "tests.getTestCaseDefinition": "retell tests cases get",
  "tests.getTestRun": "retell tests runs get",
  "tests.listBatchTests": "retell tests batch list",
  "tests.listTestCaseDefinitions": "retell tests cases list",
  "tests.listTestRuns": "retell tests runs list",
  "tests.updateTestCaseDefinition": "retell tests cases update",
  "voice.retrieve": "retell voices get",
  "voice.list": "retell voices list",
  "voice.addResource": "retell voices add-resource",
  "voice.clone": "retell voices clone",
  "voice.search": "retell voices search",
};

function sdkMethods(): string[] {
  const client = new Retell({ apiKey: "coverage-test" });
  return Object.entries(client).flatMap(([resource, value]) => {
    if (!value || typeof value !== "object" || value._client !== client) {
      return [];
    }
    const prototype = Object.getPrototypeOf(value);
    return Object.getOwnPropertyNames(prototype)
      .filter(
        (name) =>
          name !== "constructor" && typeof prototype[name] === "function",
      )
      .map((name) => `${resource}.${name}`);
  });
}

function commandPaths(command: Command, prefix = ""): string[] {
  return command.commands.flatMap((child) => {
    const path = `${prefix} ${child.name()}`.trim();
    return [path, ...commandPaths(child, path)];
  });
}

describe("Retell SDK coverage", () => {
  it("maps every SDK method to a vac command or a reason it is not exposed", () => {
    const unmapped = sdkMethods().filter((method) => !(method in COVERAGE));
    expect(unmapped).toEqual([]);
  });

  it("lists no method the SDK no longer has", () => {
    const methods = new Set(sdkMethods());
    const stale = Object.keys(COVERAGE).filter((key) => !methods.has(key));
    expect(stale).toEqual([]);
  });

  it("maps only to commands that exist", () => {
    const paths = new Set(commandPaths(createProgram()));
    const missing = Object.entries(COVERAGE)
      .filter(([, target]) => typeof target === "string" && !paths.has(target))
      .map(([method, target]) => `${method} -> ${target}`);
    expect(missing).toEqual([]);
  });
});
