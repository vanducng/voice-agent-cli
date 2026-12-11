import { getRetellClient } from "../../services/retell-client";
import { handleSdkError, outputJson } from "../../services/output-formatter";

export async function handbookPresetsCommand(): Promise<void> {
  try {
    outputJson(await getRetellClient().agent.getHandbookPresets());
  } catch (error) {
    handleSdkError(error);
  }
}
