import type { ChatRecordMessageParams } from "retell-sdk/resources/chat";
import { requireNonEmpty } from "../../../../core/flag-guards";
import { getRetellClient } from "../../services/retell-client";
import { handleSdkError, outputJson } from "../../services/output-formatter";

export const ROLES = Object.keys({
  user: true,
  transfer_target: true,
} satisfies Record<ChatRecordMessageParams["role"], true>);

export interface RecordMessageOptions {
  role: string;
  message: string;
  idempotencyKey: string;
  transferTargetName?: string;
}

export async function recordChatMessageCommand(
  chatId: string,
  options: RecordMessageOptions,
): Promise<void> {
  try {
    if (!ROLES.includes(options.role)) {
      throwValidation(`--role must be one of: ${ROLES.join(", ")}`);
    }
    if (
      options.transferTargetName !== undefined &&
      options.role !== "transfer_target"
    ) {
      throwValidation(
        "--transfer-target-name applies only with --role transfer_target",
      );
    }
    const base = {
      message: requireNonEmpty(options.message, "--message"),
      idempotency_key: requireNonEmpty(
        options.idempotencyKey,
        "--idempotency-key",
      ),
    };
    const params: ChatRecordMessageParams =
      options.role === "user"
        ? { ...base, role: "user" }
        : {
            ...base,
            role: "transfer_target",
            ...(options.transferTargetName === undefined
              ? {}
              : {
                  metadata: {
                    transfer_target_name: requireNonEmpty(
                      options.transferTargetName,
                      "--transfer-target-name",
                    ),
                  },
                }),
          };

    // An SMS chat sends before recording, so an automatic retry could send twice.
    outputJson(
      await getRetellClient().chat.recordMessage(chatId, params, {
        maxRetries: 0,
      }),
    );
  } catch (error) {
    handleSdkError(error);
  }
}

function throwValidation(message: string): never {
  const error = new Error(message);
  error.name = "ValidationError";
  throw error;
}
