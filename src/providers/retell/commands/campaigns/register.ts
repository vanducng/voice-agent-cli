import type { Command } from "commander";
import {
  createCampaignCommand,
  deleteCampaignCommand,
  DUPLICATE_MODES,
  duplicateCampaignCommand,
  getCampaignCommand,
  launchCampaignCommand,
  listCampaignsCommand,
  pauseCampaignCommand,
  PURCHASE_PROVIDERS,
  purchaseCampaignNumbersCommand,
  resumeCampaignCommand,
  SORT_ORDERS,
  stopCampaignCommand,
  updateCampaignCommand,
  uploadAndLaunchCampaignCommand,
  validateCampaignCommand,
} from "./campaigns";
import {
  CONTACT_SORT_ORDERS,
  getCampaignContactCommand,
  listCampaignContactsCommand,
  stopCampaignContactCommand,
} from "./contacts";

const FIELDS = "Comma-separated list of fields to return";
const FILTER = "Inline JSON or @path with filter_criteria";

export function registerCampaignsCommands(program: Command): void {
  const campaigns = program
    .command("campaigns")
    .description("Manage outbound Dialer campaigns and their contacts");

  campaigns
    .command("list")
    .description("List campaigns, most recently modified first")
    .option("-l, --limit <n>", "Maximum number of campaigns to return")
    .option("--pagination-key <key>", "Pagination key for the next page")
    .option("--sort-order <order>", SORT_ORDERS.join(" | "))
    .option("--search <text>", "Case-sensitive match on campaign ID or name")
    .option("--filter <json>", FILTER)
    .option("--fields <fields>", FIELDS)
    .addHelpText(
      "after",
      `
Examples:
  $ vac retell campaigns list --limit 10 --fields campaign_id,name,status
  $ vac retell campaigns list --filter '{"status":{"op":"in","type":"enum","value":["running"]}}'
`,
    )
    .action(listCampaignsCommand);

  campaigns
    .command("get <campaign_id>")
    .description("Get a campaign")
    .option("--fields <fields>", FIELDS)
    .action(getCampaignCommand);

  campaigns
    .command("create")
    .description(
      "Create a campaign from a create-campaign JSON body; without schedule_type it stays a draft",
    )
    .requiredOption("-f, --file <path>", "Path to the JSON body")
    .option("--fields <fields>", FIELDS)
    .action(createCampaignCommand);

  campaigns
    .command("update <campaign_id>")
    .description(
      "Update a campaign's configuration from a JSON body; never changes its status",
    )
    .requiredOption("-f, --file <path>", "Path to the JSON body")
    .option("--fields <fields>", FIELDS)
    .action(updateCampaignCommand);

  campaigns
    .command("delete <campaign_id>")
    .description("Delete a campaign; stop it first if it is not a draft")
    .action(deleteCampaignCommand);

  campaigns
    .command("duplicate <campaign_id>")
    .description("Copy a campaign's settings into a new draft")
    .option("--mode <mode>", DUPLICATE_MODES.join(" | "))
    .option("--fields <fields>", FIELDS)
    .action(duplicateCampaignCommand);

  campaigns
    .command("validate <campaign_id>")
    .description(
      "List every problem that would stop a draft from launching, without launching it",
    )
    .action(validateCampaignCommand);

  campaigns
    .command("launch <campaign_id>")
    .description("Launch a draft campaign now, or at --at")
    .option(
      "--at <time>",
      "Future launch time as Unix milliseconds or ISO 8601",
    )
    .option("--fields <fields>", FIELDS)
    .addHelpText(
      "after",
      `
Examples:
  $ vac retell campaigns validate camp_123
  $ vac retell campaigns launch camp_123
  $ vac retell campaigns launch camp_123 --at 2027-01-05T15:00:00Z
`,
    )
    .action(launchCampaignCommand);

  campaigns
    .command("upload-and-launch")
    .description("Create a one_time campaign from a CSV and launch it")
    .requiredOption(
      "-f, --file <path>",
      "Path to the campaign JSON (create-campaign body plus column mapping)",
    )
    .requiredOption(
      "--csv <path>",
      "Path to the contacts CSV with a header row",
    )
    .option("--fields <fields>", FIELDS)
    .action(uploadAndLaunchCampaignCommand);

  campaigns
    .command("pause <campaign_id>")
    .description("Pause a campaign; in-flight calls finish")
    .action(pauseCampaignCommand);

  campaigns
    .command("resume <campaign_id>")
    .description("Resume a paused campaign")
    .action(resumeCampaignCommand);

  campaigns
    .command("stop <campaign_id>")
    .description("Stop a campaign for good; duplicate it to run again")
    .action(stopCampaignCommand);

  campaigns
    .command("purchase-numbers <campaign_id>")
    .description(
      "Buy the numbers in number_auto_fill_config and add them to number_pool",
    )
    .requiredOption(
      "--number-provider <provider>",
      PURCHASE_PROVIDERS.join(" | "),
    )
    .action(purchaseCampaignNumbersCommand);

  const contacts = campaigns
    .command("contacts")
    .description("Read or stop the contacts enrolled in a campaign");

  contacts
    .command("list <campaign_id>")
    .description("List a campaign's contacts and where each is in its sequence")
    .option("-l, --limit <n>", "Maximum number of contacts to return")
    .option("--pagination-key <key>", "Pagination key for the next page")
    .option("--sort-order <order>", CONTACT_SORT_ORDERS.join(" | "))
    .option("--filter <json>", FILTER)
    .option("--fields <fields>", FIELDS)
    .action(listCampaignContactsCommand);

  contacts
    .command("get <campaign_contact_id>")
    .description("Get one contact's state within a campaign")
    .requiredOption("--campaign-id <id>", "Campaign the contact belongs to")
    .option("--fields <fields>", FIELDS)
    .action(getCampaignContactCommand);

  contacts
    .command("stop <campaign_contact_id>")
    .description("Stop one contact's run through a campaign")
    .requiredOption("--campaign-id <id>", "Campaign the contact belongs to")
    .action(stopCampaignContactCommand);
}
