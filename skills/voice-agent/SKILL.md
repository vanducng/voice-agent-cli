---
name: voice-agent
description: Operate Voice Agent CLI through the `vac` or `voice-agent` binary. Use when an agent needs to install or upgrade the CLI, authenticate a provider, discover commands, inspect or mutate Retell resources, inspect or repair Twilio numbers, Elastic SIP trunks, origination URLs, messages, recordings, alerts, and calls, automate JSON output, follow structured error recovery, or verify CLI behavior safely.
---

# Voice Agent

Use `vac` as the canonical binary. Treat generated help and structured responses as the runtime contract.

## Start safely

1. Confirm the binary and version:

   ```bash
   command -v vac
   vac --version
   ```

2. Install it when missing (`npm install --global voice-agent-cli`). When it is installed, compare it with the latest release:

   ```bash
   vac --version
   npm view voice-agent-cli version
   ```

   If the installed version is older, tell the user and propose `vac upgrade`. Run it only after they agree. An older `vac` can lack commands for newer Retell endpoints or reject values Retell now accepts.

3. Discover the exact command before acting:

   ```bash
   vac retell --help
   vac retell agents --help
   vac retell agents list --help
   ```

Do not assume every resource has symmetric CRUD commands or identical flags.

## Authenticate with saved login

Use the login-managed configuration as the default authentication path. Start with a bounded read:

```bash
vac retell agents list --limit 1 --fields agent_id,agent_name
```

If it fails with `NO_CONFIG`, ask the user to run this in their interactive terminal:

```bash
vac retell login
```

Login requires a TTY, prompts securely, and stores the key in `$XDG_CONFIG_HOME/voice-agent/config.json`, falling back to `~/.config/voice-agent/config.json`. After the user completes login, retry the bounded read. Do not run interactive login from a non-interactive agent shell, inspect `.env`, ask the user to expose a key, or read the saved configuration back.

For `AUTH_ERROR`, check only credential-source presence, never values. If `RETELL_API_KEY` is set, ask the user to unset or replace it because it overrides saved credentials. Otherwise, if `./.voice-agent.json` exists, ask the user to refresh it with `vac retell login --local` or remove it after confirming directory scope because it overrides global login. If neither is present, ask the user to rerun `vac retell login` in their interactive terminal. Then retry the bounded read.

Use `vac retell login --local` only when the user explicitly wants directory-scoped credentials. Use `RETELL_API_KEY` only for CI or another non-interactive environment where login cannot prompt. Never print, read back, or commit secrets or saved configuration files.

## Use the JSON contract

- Parse stdout only when the command exits successfully.
- Parse failures from stderr as `{ "ok": false, "error": { ... } }`.
- Branch on `error.code`.
- Retry only when `error.retryable` is `true`.
- Follow `error.next_steps` in order instead of inventing recovery commands.
- Use `--fields` to keep agent context small when the command supports it.
- Preserve `items`, `pagination_key`, and `has_more` on current list responses.

Example:

```bash
vac retell agents list --limit 25 --fields agent_id,agent_name | jq '.items'
```

`--help` and `--version` are human-readable discovery output, not JSON data.

## Choose the workflow

### Inspect resources

Start with the smallest list request, capture exact IDs, then retrieve the selected resource. Continue with `pagination_key` when `has_more` is true.

### Change resources

1. Retrieve the current resource and save the exact ID and version.
2. Read the target command's help.
3. Prefer a file or `@path` JSON input when supported.
4. Run `--dry-run` when available.
5. Apply the smallest requested mutation.
6. Retrieve the resource again and verify the changed fields.

Do not create, call, publish, update, or delete live resources unless the user explicitly authorizes that operation.

### Update prompts

Use the guarded pull, diff, update, publish sequence:

```bash
vac retell prompts pull agent_123
vac retell prompts diff agent_123
vac retell prompts update agent_123 --dry-run
vac retell prompts update agent_123
vac retell agents publish agent_123 --version 4
```

Publishing is a separate action. Pass an explicit draft version when it is known.

Resource versions are non-negative integers, including V0. Place resource-level `--version` after the leaf command. If publish returns success with `reconciled: true`, the initial provider response failed but the CLI confirmed the target version is published. Treat that as success. If publish still returns an error, read `agents versions` and continue while `has_more` is true before deciding whether to retry.

### Add a conversation-flow custom tool

Validate the definition before applying it:

```bash
vac retell tools add --help
vac retell tools add agent_123 --file custom-tool.json --dry-run |
  jq '{message,agent_id,tool_name,tool_id,location}'
```

After explicit authorization, apply once and capture the returned tool ID:

```bash
tool_result="$(vac retell tools add agent_123 --file custom-tool.json)"
tool_id="$(printf '%s\n' "$tool_result" | jq -er '.tool_id')"
```

For a conversation-flow custom tool, `vac` preserves a supplied `tool_id` or generates one when absent and returns it. Use the ID returned by the actual mutation when wiring the function node. Dry-run includes the tool preview, so always project safe fields and keep tool definitions and full tool responses out of logs because authorization headers may contain sensitive values. Clear captured output after verification with `unset tool_result tool_id`.

### Assign an environment tag

Read the current tag and available versions before assigning it:

```bash
vac retell agents tags assign --help
vac retell agents tags get agent_123 prod
vac retell agents versions agent_123 --fields version,is_published | jq '.items'
vac retell agents tags assign agent_123 prod --agent-version 4 --dry-run
```

Assign only after the user explicitly authorizes moving that tag, then verify it with a fresh read:

```bash
vac retell agents tags assign agent_123 prod --agent-version 4
vac retell agents tags get agent_123 prod
```

The tag must already exist. A version passed with `--agent-version` must belong to the agent. Omit `--agent-version` to keep the current version. Assigning a tag immediately switches dependent traffic, including production traffic for `prod`. The command preserves the other tags, then verifies the selected tag before returning success.

### Update tag dynamic variables

Environment tags carry their own dynamic variables. Merge values into the selected tag, or pass `--replace` to swap that tag's entire map:

```bash
vac retell agents tags assign agent_123 staging \
  --set base_url=https://staging.example.com \
  --dry-run
vac retell agents tags assign agent_123 staging \
  --dynamic-variables-file staging-variables.json \
  --replace \
  --dry-run
```

`--dynamic-variables` and `--dynamic-variables-file` are mutually exclusive. Repeatable `--set KEY=VALUE` overrides the same key from the JSON object. Values must be strings. Dry-run prints `dynamic_variables.current` and `dynamic_variables.next`. `tags get` and `tags assign` print `***` for keys whose names contain `key`, `token`, `secret`, or `password`. Treat a variable change on `prod` like moving `prod`: it changes live traffic and needs explicit authorization. Apply once, then read the tag again.

### Bind a phone number to an environment tag

Read the current number and tag before replacing a single-agent binding:

```bash
vac retell phone-numbers get +14157774444 --fields phone_number,inbound_agents,outbound_agents
vac retell agents tags get agent_123 prod
vac retell phone-numbers update --help
```

After explicit authorization, bind the inbound or outbound route and verify it with a fresh read:

```bash
vac retell phone-numbers update +14157774444 \
  --inbound-agent agent_123 \
  --inbound-agent-version prod
vac retell phone-numbers get +14157774444 --fields phone_number,inbound_agents
```

Use `--outbound-agent-version` with `--outbound-agent` for outbound routing. Each version flag requires its matching single-agent flag and accepts a numeric version, `latest`, `latest_published`, or an existing environment tag. The single-agent shorthand replaces that direction with one entry at weight `1`.

### Update an ongoing call

Retrieve the call and confirm it is ongoing before using `calls update-live`. The command accepts dynamic-variable overrides, metadata, data-storage settings, additional context, and an immediate response trigger:

```bash
vac retell calls update-live call_123 \
  --dynamic-variables '{"customer_tier":"gold"}' \
  --additional-context "The customer has completed verification." \
  --trigger-response
```

Dynamic-variable values must be strings; `null` clears the override. Use the regular call update command only for an ended call and its documented persisted fields. Retrieve the call again to verify changes when the API exposes them.

### Rerun analysis

Rerun analysis only for a completed call or chat after explicit authorization:

```bash
vac retell calls rerun-analysis call_123
vac retell chats rerun-analysis chat_123
```

Retrieve the resource before and after the mutation. Do not automatically retry either command because rerunning analysis can replace results and incur work.

### Run an outbound campaign

A campaign calls or texts real contacts. Build it as a draft, check it, and launch only after explicit authorization:

```bash
vac retell campaigns create --file campaign.json
vac retell campaigns validate camp_123
vac retell campaigns launch camp_123 --at 2027-01-05T15:00:00Z
vac retell campaigns get camp_123 --fields campaign_id,status
vac retell campaigns contacts list camp_123 --limit 25 --fields campaign_contact_id,stage
```

`validate` returns `problems`; launch only when it is empty. `launch` without `--at` starts dialing now. `pause` stops new dials and `resume` continues; `stop` is final, so `duplicate` a stopped campaign to run it again. `upload-and-launch` creates and launches in one request, so confirm the CSV and the campaign body with the user first. Mask contact phone numbers to the last 4 digits in reports.

### Reply in an escalated chat

`chats record-message` records a human's message in a chat handed off from the agent. On an SMS chat a `transfer_target` message is also sent as an SMS:

```bash
vac retell chats record-message chat_123 --role transfer_target \
  --message "Hi, this is Sam from support." --idempotency-key msg-001
```

Use a new `--idempotency-key` for each message. Rerunning with a key that already succeeded returns the original `message_id` without sending again. After a failure, the SMS may already have gone out, so read the chat with `vac retell chats get chat_123` before retrying with the same key.

## Inspect Twilio voice routing

Reads are safe. A write needs explicit authorization for that exact change, a fresh confirmation, and `--dry-run` first. Do not infer authorization from an earlier read or from a different resource.

Discover the command before acting:

```bash
vac twilio --help
vac twilio numbers --help
vac twilio trunks origination --help
vac twilio calls list --help
vac twilio messages list --help
vac twilio alerts list --help
```

Authenticate with one complete set of environment variables, or with saved login. If any of `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_API_KEY`, or `TWILIO_API_SECRET` is set, that environment is the only credential source. Do not mix it with the file.

```bash
vac twilio numbers list --limit 1 --fields sid,phone_number,trunk_sid
```

Use either `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`, or `TWILIO_ACCOUNT_SID`, `TWILIO_API_KEY`, and `TWILIO_API_SECRET`. If the bounded read fails with `NO_CONFIG`, ask the user to run `vac twilio login` in their interactive terminal. Login requires a TTY and stores credentials beside other providers in `$XDG_CONFIG_HOME/voice-agent/config.json`, falling back to `~/.config/voice-agent/config.json`. `./.voice-agent.json` overrides that file. Do not run interactive login from a non-interactive agent shell, inspect `.env`, ask the user to expose a secret, or read the saved configuration back.

For `AUTH_ERROR` or `CONFLICTING_CREDENTIALS`, check only which variable names are present. Never print credential values. If environment variables are set, ask the user to unset or replace them because they override saved login.

Read the routing before proposing a change:

```bash
vac twilio numbers get +15555550100 --fields sid,phone_number,trunk_sid,voice_url
vac twilio trunks get TKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
vac twilio calls list --start-after 2026-10-10T00:00:00Z --start-before 2026-10-10T01:00:00Z --limit 20
vac twilio calls list --to +15555550100 --limit 20
```

`--from` and `--to` match an E.164 number or that same number inside a SIP URI. A trunking-originating call often stores `To` as `:+15555550100@sip.example.com`, which Twilio's own filter misses. Pass the returned `pagination_key` back with the same `--from`, `--to`, `--status`, and start window.

`trunks get` includes origination URLs (`sip_url`, `enabled`, `priority`, `weight`), attached phone numbers, `auth_type`, and disaster-recovery settings. Continue with `--pagination-key` while `has_more` is true. Mask phone numbers to the last 4 digits in notes and reports.

Message list and get omit `body` unless `--include-body` is set. Alert list omits alert text. Alert get redacts it. Never request or print request variables, response bodies, recording media, or credential passwords. `calls events` returns redacted Programmable Voice request and response summaries. Twilio exposes them about 15 minutes after the call ends. Elastic SIP trunk calls return `NOT_FOUND` because they have no events subresource.

Dry-run the exact write and show the user `before` and `after`:

```bash
vac twilio numbers update +15555550100 \
  --trunk TKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx --dry-run
vac twilio numbers update PNxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  --trunk none --dry-run
vac twilio trunks origination add TKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  --sip-url sip:example.pstn.example.com --priority 10 --weight 10 --dry-run
vac twilio trunks origination update TKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  OUxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx --enabled false --dry-run
vac twilio trunks origination remove TKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  OUxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx --dry-run
vac twilio trunks update TKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  --disaster-recovery-url none --recording-mode do-not-record --dry-run
vac twilio trunks credentials associate TKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  --credential-list CLxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx --dry-run
vac twilio trunks ip-access-control-lists associate TKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  --ip-access-control-list ALxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx --dry-run
```

`--trunk none` detaches the number. `--disaster-recovery-url none` clears that URL. `--sip-url` must be a `sip:` URI. Credential and IP access control commands associate an existing SID. After the user explicitly authorizes that command, run it once without `--dry-run`. The command reads the resource back and returns `dry_run: false`. If it returns `RECONCILIATION_FAILED`, read the resource again and do not repeat the write until that read shows the change is still absent. Rate limit, server, timeout, and connection failures on a write are not retryable for the same reason.

Do not send messages, place calls, purchase or release numbers, create or delete trunks, rename a trunk domain, create SIP credentials, or download recording media.

## Handle failures for another agent

Report the command category, `error.code`, safe message, retryability, and ordered `next_steps`. Never include secret values or entire configuration files. If the CLI rejects a flag or command, run the nearest `--help` command and correct the invocation from that output.

## Verify completion

Provide evidence from a final read-only retrieval or list call. State the affected resource ID and version when applicable, the command exit status, and the safe response fields that prove the result. For repository changes, also run the project's typecheck, tests, package smoke, and relevant live read-only smoke test.
