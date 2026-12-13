/**
 * Phone Numbers List Command
 *
 * Lists phone numbers, optionally filtered.
 * Usage: vac retell phone-numbers list
 */

import { getRetellClient } from "../../services/retell-client";
import {
  outputJson,
  handleSdkError,
  filterFields,
} from "../../services/output-formatter";
import { parsePositiveIntegerFlag } from "../../../../core/numeric-flag";
import {
  getPaginatedItems,
  withPaginationMetadata,
} from "../../../../core/paginated-response";
import { loadJsonArg } from "../../../../core/json-arg";
import type { PhoneNumberSearchParams } from "retell-sdk/resources/phone-number";

export const SORT_ORDERS = Object.keys({
  ascending: true,
  descending: true,
} satisfies Record<NonNullable<PhoneNumberSearchParams["sort_order"]>, true>);

export interface ListPhoneNumbersOptions {
  limit?: string;
  paginationKey?: string;
  sortOrder?: string;
  filter?: string;
  fields?: string;
}

/**
 * List all phone numbers
 *
 * @param options Command options
 */
export async function listPhoneNumbersCommand(
  options: ListPhoneNumbersOptions = {},
): Promise<void> {
  try {
    const client = getRetellClient();
    const query: PhoneNumberSearchParams = {};
    if (options.limit !== undefined) {
      query.limit = parsePositiveIntegerFlag(options.limit, "--limit");
    }
    if (options.paginationKey) query.pagination_key = options.paginationKey;
    if (options.sortOrder) {
      if (!SORT_ORDERS.includes(options.sortOrder)) {
        throwValidation(
          `--sort-order must be one of: ${SORT_ORDERS.join(", ")}`,
        );
      }
      query.sort_order =
        options.sortOrder as PhoneNumberSearchParams["sort_order"];
    }
    const filter = loadJsonArg(options.filter, "--filter");
    if (filter !== undefined) {
      if (
        filter === null ||
        typeof filter !== "object" ||
        Array.isArray(filter)
      ) {
        throwValidation("--filter must be a JSON object");
      }
      query.filter_criteria =
        filter as PhoneNumberSearchParams["filter_criteria"];
    }

    const response = await client.phoneNumber.search(query);
    const phoneNumbers = getPaginatedItems(response);

    // Format for cleaner output
    const formatted = phoneNumbers.map((pn) => ({
      phone_number: pn.phone_number,
      phone_number_pretty: pn.phone_number_pretty,
      phone_number_type: pn.phone_number_type,
      nickname: pn.nickname,
      inbound_agents: pn.inbound_agents ?? [],
      outbound_agents: pn.outbound_agents ?? [],
    }));

    // Apply field filtering if requested
    const output = options.fields
      ? filterFields(
          formatted,
          options.fields.split(",").map((f) => f.trim()),
        )
      : formatted;

    outputJson(withPaginationMetadata(response, output));
  } catch (error) {
    handleSdkError(error);
  }
}

function throwValidation(message: string): never {
  const err = new Error(message);
  err.name = "ValidationError";
  throw err;
}
