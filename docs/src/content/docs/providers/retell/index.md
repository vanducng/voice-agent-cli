---
title: Retell
description: Current provider coverage and SDK boundary
---

Retell is the first provider. The integration is built on the official `retell-sdk`, pinned exactly to `6.2.28` in the root `package.json` and `package-lock.json` as of 2026-12-10. Twilio is documented separately.

The `vac retell` namespace covers:

| Area               | Command groups                                                  |
| ------------------ | --------------------------------------------------------------- |
| Authentication     | `login`                                                         |
| Agents and prompts | `agents`, `agent`, `agent-publish`, `prompts`, `tools`, `tests` |
| Calls              | `calls`, `transcripts`, `batch-calls`, `exports`, `concurrency` |
| Outbound campaigns | `campaigns`, `campaigns contacts`                               |
| Response engines   | `llms`, `flows`, `flow-components`                              |
| Chat               | `chat-agents`, `chats`, `playground`                            |
| Other resources    | `phone-numbers`, `voices`, `kb`                                 |

Use generated help for the exact operations and flags because command groups do not share a universal CRUD surface:

```bash
vac retell --help
vac retell phone-numbers --help
```

Every command calls an SDK resource method through the client in `src/providers/retell/services/retell-client.ts`. `src/providers/retell/sdk-coverage.test.ts` maps each method of the pinned SDK to its `vac` command, or gives the reason it is not exposed.

Inspect and assign environment tags through the agent namespace:

```bash
vac retell agents tags get agent_123 prod
vac retell agents tags assign agent_123 prod --agent-version 4 --dry-run
vac retell agents tags assign agent_123 prod --agent-version 4
vac retell agents tags assign agent_123 staging \
  --dynamic-variables '{"base_url":"https://staging.example.com"}' \
  --dry-run
```

The assignment command requires an existing tag. `--agent-version` moves it. Dynamic-variable flags merge into the selected tag unless `--replace` is set, and the other tags stay as they are. `PATCH /update-agent-root/{agent_id}` sends the complete tag map. The command verifies the selected tag after the update. Secret-looking variable names are masked in command output. Moving `prod`, or changing variables on a tag that traffic uses, takes effect immediately.

Phone-number bindings can resolve through a tag instead of a fixed numeric version:

```bash
vac retell phone-numbers update +14157774444 \
  --inbound-agent agent_123 \
  --inbound-agent-version prod
```

The paired outbound flags are `--outbound-agent` and `--outbound-agent-version`. Read the number before and after the update because replacing a single-agent binding is an immediate routing change.

## Outbound campaigns

Campaigns call or text a contact list through a sequence of steps, with retries, compliance checks, and caller-ID pools. They replace batch calls for multi-step outreach. A campaign is created from the create-campaign JSON body and stays a draft until it is launched:

```bash
vac retell campaigns create --file campaign.json
vac retell campaigns validate camp_123
vac retell campaigns launch camp_123 --at 2027-01-05T15:00:00Z
vac retell campaigns contacts list camp_123 --limit 25 --fields campaign_contact_id,stage
vac retell campaigns pause camp_123
```

`validate` returns every problem that would stop a launch and changes nothing; run it before `launch`. `upload-and-launch --file campaign.json --csv contacts.csv` creates a one-time campaign from a CSV and launches it in one request. Launching places real calls and messages. `stop` is final: duplicate a stopped campaign to run it again.

Read [API compatibility](./compatibility/) before updating the SDK or sending raw Retell payloads.
