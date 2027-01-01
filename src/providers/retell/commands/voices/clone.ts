/**
 * Voices Clone Command
 *
 * Clones a voice from one or more audio files.
 * Usage: vac retell voices clone --voice-name <n> --voice-provider <p> --file <path> [--file <path>...]
 */

import { createReadStream, existsSync } from "fs";
import { getRetellClient } from "../../services/retell-client";
import {
  outputJson,
  handleSdkError,
  filterFields,
} from "../../services/output-formatter";
import { requireNonEmpty } from "../../../../core/flag-guards";
import type { VoiceCloneParams } from "retell-sdk/resources/voice";

export const VALID_PROVIDERS = Object.keys({
  elevenlabs: true,
  cartesia: true,
  minimax: true,
  fish_audio: true,
  platform: true,
  inworld: true,
  openai: true,
  xai: true,
} satisfies Record<VoiceCloneParams["voice_provider"], true>);

export const VALID_GENDERS = Object.keys({
  male: true,
  female: true,
  neutral: true,
} satisfies Record<NonNullable<VoiceCloneParams["gender"]>, true>);

export const VALID_AGES = Object.keys({
  Young: true,
  "Middle Aged": true,
  Old: true,
} satisfies Record<NonNullable<VoiceCloneParams["age"]>, true>);

export const VALID_ACCENTS = Object.keys({
  American: true,
  British: true,
  Mexican: true,
  Indian: true,
  German: true,
  Spanish: true,
  Australian: true,
  Chinese: true,
  French: true,
  Brazilian: true,
  Japanese: true,
  Filipino: true,
  Irish: true,
  Argentine: true,
  Italian: true,
  Portuguese: true,
  Dutch: true,
  Indonesian: true,
  Singaporean: true,
} satisfies Record<NonNullable<VoiceCloneParams["accent"]>, true>);

const MAX_CLONE_FILES = {
  elevenlabs: 25,
  cartesia: 1,
  minimax: 1,
  fish_audio: 25,
  platform: 25,
  inworld: 3,
  openai: 1,
  xai: 1,
} satisfies Record<VoiceCloneParams["voice_provider"], number>;

export interface CloneVoiceOptions {
  voiceName: string;
  voiceProvider: string;
  file?: string[];
  consentRecording?: string;
  gender?: string;
  accent?: string;
  age?: string;
  fields?: string;
}

export async function cloneVoiceCommand(
  options: CloneVoiceOptions,
): Promise<void> {
  try {
    if (!VALID_PROVIDERS.includes(options.voiceProvider as never)) {
      throwValidation(
        `--voice-provider must be one of: ${VALID_PROVIDERS.join(", ")}`,
      );
    }

    const files = options.file ?? [];
    if (files.length === 0) {
      throwValidation("at least one --file is required");
    }

    const voiceProvider =
      options.voiceProvider as VoiceCloneParams["voice_provider"];
    const maxFiles = MAX_CLONE_FILES[voiceProvider];
    if (files.length > maxFiles) {
      throwValidation(
        `--voice-provider ${voiceProvider} accepts at most ${maxFiles} --file value${maxFiles === 1 ? "" : "s"}`,
      );
    }

    for (const path of files) {
      if (!existsSync(path)) {
        throwValidation(`--file: not found: ${path}`);
      }
    }

    if (voiceProvider === "openai" && !options.consentRecording) {
      throwValidation(
        "--consent-recording is required when --voice-provider is openai",
      );
    }
    if (options.consentRecording && !existsSync(options.consentRecording)) {
      throwValidation(
        `--consent-recording: not found: ${options.consentRecording}`,
      );
    }

    if (options.gender && !VALID_GENDERS.includes(options.gender as never)) {
      throwValidation(`--gender must be one of: ${VALID_GENDERS.join(", ")}`);
    }
    if (options.accent && !VALID_ACCENTS.includes(options.accent as never)) {
      throwValidation(`--accent must be one of: ${VALID_ACCENTS.join(", ")}`);
    }
    if (options.age && !VALID_AGES.includes(options.age as never)) {
      throwValidation(`--age must be one of: ${VALID_AGES.join(", ")}`);
    }

    const params: VoiceCloneParams = {
      voice_name: requireNonEmpty(options.voiceName, "--voice-name"),
      voice_provider: voiceProvider,
      files: files.map((p) => createReadStream(p)),
    };
    if (options.consentRecording)
      params.consent_recording = createReadStream(options.consentRecording);
    if (options.gender)
      params.gender = options.gender as VoiceCloneParams["gender"];
    if (options.accent)
      params.accent = options.accent as VoiceCloneParams["accent"];
    if (options.age) params.age = options.age as VoiceCloneParams["age"];

    const client = getRetellClient();
    const voice = await client.voice.clone(params);

    const output = options.fields
      ? filterFields(
          voice,
          options.fields.split(",").map((f) => f.trim()),
        )
      : voice;

    outputJson(output);
  } catch (error) {
    handleSdkError(error);
  }
}

function throwValidation(message: string): never {
  const err = new Error(message);
  err.name = "ValidationError";
  throw err;
}
