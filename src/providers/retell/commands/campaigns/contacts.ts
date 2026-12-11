import type { CampaignContactListParams } from "retell-sdk/resources/campaign-contact";
import { parsePositiveIntegerFlag } from "../../../../core/numeric-flag";
import { getRetellClient } from "../../services/retell-client";
import {
  loadFilter,
  outputPage,
  outputResult,
  requireOneOf,
  type FieldsOption,
} from "./campaigns";

export const CONTACT_SORT_ORDERS = Object.keys({
  asc: true,
  desc: true,
} satisfies Record<NonNullable<CampaignContactListParams["sort_order"]>, true>);

export interface ListCampaignContactsOptions extends FieldsOption {
  limit?: string;
  paginationKey?: string;
  sortOrder?: string;
  filter?: string;
}

export async function listCampaignContactsCommand(
  campaignId: string,
  options: ListCampaignContactsOptions,
): Promise<void> {
  await outputPage(async () => {
    requireOneOf(options.sortOrder, CONTACT_SORT_ORDERS, "--sort-order");
    const params: CampaignContactListParams = {};
    if (options.limit !== undefined) {
      params.limit = parsePositiveIntegerFlag(options.limit, "--limit");
    }
    if (options.paginationKey) params.pagination_key = options.paginationKey;
    if (options.sortOrder) {
      params.sort_order =
        options.sortOrder as CampaignContactListParams["sort_order"];
    }
    const filter = loadFilter(options.filter);
    if (filter !== undefined) {
      params.filter_criteria =
        filter as CampaignContactListParams["filter_criteria"];
    }
    return getRetellClient().campaignContact.list(campaignId, params);
  }, options.fields);
}

export async function getCampaignContactCommand(
  campaignContactId: string,
  options: FieldsOption & { campaignId: string },
): Promise<void> {
  await outputResult(
    () =>
      getRetellClient().campaignContact.get(campaignContactId, {
        campaign_id: options.campaignId,
      }),
    options.fields,
  );
}

export async function stopCampaignContactCommand(
  campaignContactId: string,
  options: { campaignId: string },
): Promise<void> {
  await outputResult(() =>
    getRetellClient().campaignContact.stop(campaignContactId, {
      campaign_id: options.campaignId,
    }),
  );
}
