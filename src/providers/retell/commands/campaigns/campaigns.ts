import { createReadStream, existsSync } from "fs";
import type {
  CampaignCreateParams,
  CampaignDuplicateParams,
  CampaignLaunchParams,
  CampaignListParams,
  CampaignPurchaseNumbersParams,
  CampaignUpdateParams,
  CampaignUploadAndLaunchParams,
} from "retell-sdk/resources/campaign";
import { loadJsonArg, readJsonObjectFile } from "../../../../core/json-arg";
import { parsePositiveIntegerFlag } from "../../../../core/numeric-flag";
import {
  getPaginatedItems,
  withPaginationMetadata,
} from "../../../../core/paginated-response";
import { getRetellClient } from "../../services/retell-client";
import {
  filterFields,
  handleSdkError,
  outputJson,
  outputSuccess,
} from "../../services/output-formatter";

export const SORT_ORDERS = Object.keys({
  ascending: true,
  descending: true,
} satisfies Record<NonNullable<CampaignListParams["sort_order"]>, true>);

export const DUPLICATE_MODES = Object.keys({
  settings_only: true,
  settings_and_contacts: true,
  settings_and_uncontacted_contacts: true,
} satisfies Record<NonNullable<CampaignDuplicateParams["mode"]>, true>);

export const PURCHASE_PROVIDERS = Object.keys({
  twilio: true,
  telnyx: true,
} satisfies Record<CampaignPurchaseNumbersParams["number_provider"], true>);

export interface FieldsOption {
  fields?: string;
}

export interface ListCampaignsOptions extends FieldsOption {
  limit?: string;
  paginationKey?: string;
  sortOrder?: string;
  search?: string;
  filter?: string;
}

export function throwValidation(message: string): never {
  const error = new Error(message);
  error.name = "ValidationError";
  throw error;
}

export function requireOneOf(
  value: string | undefined,
  allowed: string[],
  flag: string,
): void {
  if (value !== undefined && !allowed.includes(value)) {
    throwValidation(`${flag} must be one of: ${allowed.join(", ")}`);
  }
}

export function loadFilter(value: string | undefined): unknown {
  const filter = loadJsonArg(value, "--filter");
  if (
    filter !== undefined &&
    (filter === null || typeof filter !== "object" || Array.isArray(filter))
  ) {
    throwValidation("--filter must be a JSON object");
  }
  return filter;
}

export function selectFields(data: unknown, fields?: string): unknown {
  return fields
    ? filterFields(
        data,
        fields.split(",").map((field) => field.trim()),
      )
    : data;
}

export async function outputResult(
  request: () => Promise<unknown>,
  fields?: string,
): Promise<void> {
  try {
    outputJson(selectFields(await request(), fields));
  } catch (error) {
    handleSdkError(error);
  }
}

export async function outputPage(
  request: () => Promise<{
    items?: unknown[] | null;
    has_more?: boolean;
    pagination_key?: string;
    total?: number;
  }>,
  fields?: string,
): Promise<void> {
  try {
    const response = await request();
    const items = getPaginatedItems(response);
    outputJson({
      ...withPaginationMetadata(
        response,
        fields ? (selectFields(items, fields) as unknown[]) : items,
      ),
      ...(response.total === undefined ? {} : { total: response.total }),
    });
  } catch (error) {
    handleSdkError(error);
  }
}

export async function listCampaignsCommand(
  options: ListCampaignsOptions,
): Promise<void> {
  await outputPage(async () => {
    requireOneOf(options.sortOrder, SORT_ORDERS, "--sort-order");
    const params: CampaignListParams = {};
    if (options.limit !== undefined) {
      params.limit = parsePositiveIntegerFlag(options.limit, "--limit");
    }
    if (options.paginationKey) params.pagination_key = options.paginationKey;
    if (options.sortOrder) {
      params.sort_order = options.sortOrder as CampaignListParams["sort_order"];
    }
    if (options.search) params.search_query = options.search;
    const filter = loadFilter(options.filter);
    if (filter !== undefined) {
      params.filter_criteria = filter as CampaignListParams["filter_criteria"];
    }
    return getRetellClient().campaign.list(params);
  }, options.fields);
}

export async function getCampaignCommand(
  campaignId: string,
  options: FieldsOption,
): Promise<void> {
  await outputResult(
    () => getRetellClient().campaign.get(campaignId),
    options.fields,
  );
}

export async function createCampaignCommand(
  options: FieldsOption & { file: string },
): Promise<void> {
  await outputResult(
    () =>
      getRetellClient().campaign.create(
        readJsonObjectFile(
          options.file,
          "--file",
        ) as unknown as CampaignCreateParams,
      ),
    options.fields,
  );
}

export async function updateCampaignCommand(
  campaignId: string,
  options: FieldsOption & { file: string },
): Promise<void> {
  await outputResult(
    () =>
      getRetellClient().campaign.update(
        campaignId,
        readJsonObjectFile(
          options.file,
          "--file",
        ) as unknown as CampaignUpdateParams,
      ),
    options.fields,
  );
}

export async function deleteCampaignCommand(campaignId: string): Promise<void> {
  try {
    await getRetellClient().campaign.delete(campaignId);
    outputSuccess({
      message: "Campaign deleted successfully",
      campaign_id: campaignId,
      operation: "delete",
    });
  } catch (error) {
    handleSdkError(error);
  }
}

export async function duplicateCampaignCommand(
  campaignId: string,
  options: FieldsOption & { mode?: string },
): Promise<void> {
  await outputResult(() => {
    requireOneOf(options.mode, DUPLICATE_MODES, "--mode");
    return getRetellClient().campaign.duplicate(
      campaignId,
      options.mode
        ? { mode: options.mode as CampaignDuplicateParams["mode"] }
        : {},
    );
  }, options.fields);
}

export async function validateCampaignCommand(
  campaignId: string,
): Promise<void> {
  await outputResult(() => getRetellClient().campaign.validate(campaignId));
}

export function parseLaunchTime(value: string): number {
  const timestamp = /^\d+$/.test(value) ? Number(value) : Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    throwValidation(
      "--at must be Unix milliseconds or an ISO 8601 time, such as 2027-01-05T15:00:00Z",
    );
  }
  return timestamp;
}

export async function launchCampaignCommand(
  campaignId: string,
  options: FieldsOption & { at?: string },
): Promise<void> {
  await outputResult(() => {
    const params: CampaignLaunchParams =
      options.at === undefined
        ? { schedule_type: "now" }
        : {
            schedule_type: "scheduled",
            schedule_timestamp: parseLaunchTime(options.at),
          };
    return getRetellClient().campaign.launch(campaignId, params);
  }, options.fields);
}

export async function uploadAndLaunchCampaignCommand(
  options: FieldsOption & { file: string; csv: string },
): Promise<void> {
  await outputResult(() => {
    const campaign = readJsonObjectFile(
      options.file,
      "--file",
    ) as unknown as CampaignUploadAndLaunchParams["campaign"];
    if (!existsSync(options.csv)) {
      throwValidation(`--csv: file not found: ${options.csv}`);
    }
    return getRetellClient().campaign.uploadAndLaunch({
      campaign,
      file: createReadStream(options.csv),
    });
  }, options.fields);
}

export async function pauseCampaignCommand(campaignId: string): Promise<void> {
  await outputResult(() => getRetellClient().campaign.pause(campaignId));
}

export async function resumeCampaignCommand(campaignId: string): Promise<void> {
  await outputResult(() => getRetellClient().campaign.resume(campaignId));
}

export async function stopCampaignCommand(campaignId: string): Promise<void> {
  await outputResult(() => getRetellClient().campaign.stop(campaignId));
}

export async function purchaseCampaignNumbersCommand(
  campaignId: string,
  options: { numberProvider: string },
): Promise<void> {
  await outputResult(() => {
    requireOneOf(
      options.numberProvider,
      PURCHASE_PROVIDERS,
      "--number-provider",
    );
    return getRetellClient().campaign.purchaseNumbers(campaignId, {
      number_provider:
        options.numberProvider as CampaignPurchaseNumbersParams["number_provider"],
    });
  });
}
