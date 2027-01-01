/**
 * Tools Remove Command
 *
 * Removes a tool from an agent configuration.
 * Supports both Retell LLM and Conversation Flow agents.
 */

import { getRetellClient } from "../../services/retell-client";
import { resolveToolsSource, findTool } from "../../services/tool-resolver";
import {
  outputSuccess,
  outputError,
  handleSdkError,
} from "../../services/output-formatter";
import type { ToolMutationOutput } from "../../types/tools";
import { rejectRemovedLlmStateOption } from "../../services/agent-payload";

/**
 * Options for the remove tool command
 */
export interface RemoveToolOptions {
  /** State name where tool exists (Retell LLM only) */
  state?: string;
  /** Component ID where tool exists (Conversation Flow only) */
  component?: string;
  /** Preview changes without applying */
  dryRun?: boolean;
}

/**
 * Remove a tool from an agent
 *
 * @param agentId The unique agent ID
 * @param toolName The name of the tool to remove
 * @param options Command options
 */
export async function removeToolCommand(
  agentId: string,
  toolName: string,
  options: RemoveToolOptions,
): Promise<void> {
  try {
    // Resolve current tools
    const source = await resolveToolsSource(agentId);

    if (source.type === "custom-llm") {
      outputError(source.error, "CUSTOM_LLM_NOT_SUPPORTED");
      return;
    }

    if (source.type === "retell-llm") {
      rejectRemovedLlmStateOption(options.state);
    }

    const locationHint =
      source.type === "retell-llm" ? undefined : options.component;

    // Find existing tool
    const existingTool = await findTool(agentId, toolName, locationHint);
    if (!existingTool) {
      let errorMsg = `Tool '${toolName}' not found`;
      if (locationHint) {
        errorMsg += ` in ${source.type === "retell-llm" ? "state" : "component"} '${locationHint}'`;
      }
      outputError(errorMsg, "TOOL_NOT_FOUND");
      return;
    }

    const client = getRetellClient();

    if (source.type === "retell-llm") {
      // Handle dry-run
      if (options.dryRun) {
        outputSuccess({
          message: "Dry run - no changes applied",
          agent_id: agentId,
          agent_name: source.agentName,
          tool_name: toolName,
          operation: "remove",
          location: existingTool.tool.location,
          tool_to_remove: existingTool.tool.tool,
        });
        return;
      }

      const llm = await client.llm.retrieve(source.llmId);
      const generalTools = [...(llm.general_tools ?? [])];
      const toolIndex = generalTools.findIndex((t: any) => t.name === toolName);

      if (toolIndex === -1) {
        outputError(
          `Tool '${toolName}' not found in general tools`,
          "TOOL_NOT_FOUND",
        );
        return;
      }

      generalTools.splice(toolIndex, 1);

      await client.llm.update(source.llmId, {
        general_tools: generalTools as any,
      });

      const output: ToolMutationOutput = {
        message: "Tool removed successfully (draft version)",
        agent_id: agentId,
        agent_name: source.agentName,
        tool_name: toolName,
        operation: "remove",
        location: { location: "general" },
        note: `Run 'vac retell agents publish ${agentId}' to publish changes to production`,
      };
      outputSuccess(output);
    } else {
      // Conversation Flow
      // Handle dry-run
      if (options.dryRun) {
        outputSuccess({
          message: "Dry run - no changes applied",
          agent_id: agentId,
          agent_name: source.agentName,
          tool_name: toolName,
          operation: "remove",
          location: existingTool.tool.location,
          tool_to_remove: existingTool.tool.tool,
        });
        return;
      }

      // Get current flow config
      const flow = await client.conversationFlow.retrieve(source.flowId);

      if (existingTool.tool.location.location === "component") {
        const componentId = existingTool.tool.location.componentId!;
        const components = flow.components ?? [];
        const compIndex = components.findIndex((c) => c.name === componentId);

        if (compIndex === -1) {
          outputError(
            `Component '${componentId}' not found`,
            "COMPONENT_NOT_FOUND",
          );
          return;
        }

        // Remove tool from component
        const updatedComponents = [...components];
        const compTools = [...(updatedComponents[compIndex].tools ?? [])];
        const toolIndex = compTools.findIndex((t: any) => t.name === toolName);

        if (toolIndex === -1) {
          outputError(
            `Tool '${toolName}' not found in component '${componentId}'`,
            "TOOL_NOT_FOUND",
          );
          return;
        }

        compTools.splice(toolIndex, 1);
        updatedComponents[compIndex] = {
          ...updatedComponents[compIndex],
          tools: compTools as any,
        };

        await client.conversationFlow.update(source.flowId, {
          components: updatedComponents as any,
        });

        const output: ToolMutationOutput = {
          message: "Tool removed successfully (draft version)",
          agent_id: agentId,
          agent_name: source.agentName,
          tool_name: toolName,
          operation: "remove",
          location: { location: "component", componentId },
          note: `Run 'vac retell agents publish ${agentId}' to publish changes to production`,
        };
        outputSuccess(output);
      } else {
        // Remove from flow-level tools
        const flowTools = [...(flow.tools ?? [])];
        const toolIndex = flowTools.findIndex((t: any) => t.name === toolName);

        if (toolIndex === -1) {
          outputError(
            `Tool '${toolName}' not found in flow tools`,
            "TOOL_NOT_FOUND",
          );
          return;
        }

        flowTools.splice(toolIndex, 1);

        await client.conversationFlow.update(source.flowId, {
          tools: flowTools as any,
        });

        const output: ToolMutationOutput = {
          message: "Tool removed successfully (draft version)",
          agent_id: agentId,
          agent_name: source.agentName,
          tool_name: toolName,
          operation: "remove",
          location: { location: "flow" },
          note: `Run 'vac retell agents publish ${agentId}' to publish changes to production`,
        };
        outputSuccess(output);
      }
    }
  } catch (error) {
    handleSdkError(error);
  }
}
