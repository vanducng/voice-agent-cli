import { getRetellClient } from "../../services/retell-client";
import { handleSdkError, outputJson } from "../../services/output-formatter";

export async function rerunCallAnalysisCommand(callId: string): Promise<void> {
  try {
    const result = await getRetellClient().call.rerunAnalysis(callId, {
      maxRetries: 0,
    });
    outputJson(result);
  } catch (error) {
    handleSdkError(error);
  }
}
