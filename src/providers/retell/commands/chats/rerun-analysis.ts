import { getRetellClient } from "../../services/retell-client";
import { handleSdkError, outputJson } from "../../services/output-formatter";

export async function rerunChatAnalysisCommand(chatId: string): Promise<void> {
  try {
    const result = await getRetellClient().chat.rerunAnalysis(chatId, {
      maxRetries: 0,
    });
    outputJson(result);
  } catch (error) {
    handleSdkError(error);
  }
}
