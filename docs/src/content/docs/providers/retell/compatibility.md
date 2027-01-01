---
title: Retell API compatibility
description: Current Retell SDK, endpoint, and payload compatibility
---

This page records the verified Retell contract as of 2027-01-01. The package pins `retell-sdk` to exactly `6.2.33`.

The CLI calls only current endpoints. It requires the current paginated response envelope with `items` and preserves optional `pagination_key` and `has_more` metadata. Legacy arrays and wrapper objects are rejected with an explicit contract error.

## Current endpoint coverage

| CLI operation | Current Retell contract | Implementation |
| --- | --- | --- |
| Voice agents list | `POST /v2/list-agents` with `channel: "voice"` | `client.agent.list()` |
| Chat agents list | `POST /v2/list-agents` with `channel: "chat"` | `client.chatAgent.list()` |
| Calls list and search | `POST /v3/list-calls` | `client.call.list()` |
| Web call create | `POST /v3/create-web-call` | `client.call.createWebCall()` |
| Chats list | `POST /v3/list-chats` | `client.chat.list()` |
| Batch tests list | `GET /v2/list-batch-tests` | `client.tests.listBatchTests()` |
| Conversation flow components list | `GET /v2/list-conversation-flow-components` | `client.conversationFlowComponent.list()` |
| Conversation flows list | `GET /v2/list-conversation-flows` | `client.conversationFlow.list()` |
| Phone numbers list | `POST /v2/list-phone-numbers` with optional `filter_criteria` | `client.phoneNumber.search()` |
| Retell LLMs list | `GET /v2/list-retell-llms` | `client.llm.list()` |
| Retell LLM create and update | `POST /create-retell-llm`, `PATCH /update-retell-llm/{llm_id}` with `model_config` | `client.llm.create()`, `client.llm.update()`; `--model` and `--s2s-model` build `model_config`, and `--file` bodies with `model`, `s2s_model`, `model_high_priority`, `model_ultrafast`, `model_temperature`, `backup_model`, or `states` are rejected |
| Test case definitions list | `GET /v2/list-test-case-definitions` | `client.tests.listTestCaseDefinitions()` |
| Test runs list | `GET /v2/list-test-runs/{test_case_batch_job_id}` | `client.tests.listTestRuns()` |
| Agent versions list | `GET /list-agent-versions/{agent_id}` | `client.agent.listVersions()` |
| Agent publish | `POST /publish-agent-version/{agent_id}` with an explicit version | `client.agent.publish()` or `client.chatAgent.publish()` |
| Agent tags read | `GET /get-agent-root/{agent_id}` | `client.agent.getRoot()`, keeping the response `ETag` |
| Agent tag assignment and tag dynamic variables | `PATCH /update-agent-root/{agent_id}` with the complete tag map and `If-Match`. Each tag is `{ version, dynamic_variables }`, and `dynamic_variables` is a string map | `client.agent.updateRoot()` |
| Agent Handbook presets | `GET /get-handbook-presets` | `client.agent.getHandbookPresets()` |
| Live call override | `PATCH /v2/update-live-call/{call_id}` | `client.call.updateLive()` |
| Call analysis rerun | `PUT /rerun-call-analysis/{call_id}` | `client.call.rerunAnalysis()` with automatic retries disabled |
| Chat analysis rerun | `PUT /rerun-chat-analysis/{chat_id}` | `client.chat.rerunAnalysis()` with automatic retries disabled |
| Escalated chat message | `POST /record-chat-message/{chat_id}` with an idempotency key | `client.chat.recordMessage()` with automatic retries disabled |
| Campaigns | `create-campaign`, `get-campaign`, `list-campaign`, `update-campaign`, `delete-campaign`, `duplicate-campaign`, `validate-campaign`, `launch-campaign`, `upload-and-launch-campaign`, `pause-campaign`, `resume-campaign`, `stop-campaign`, `purchase-campaign-numbers` | `client.campaign.*` |
| Campaign contacts | `list-campaign-contacts`, `get-campaign-contact`, `stop-campaign-contact` | `client.campaignContact.*` |

No command sends a raw HTTP request. `calls create-web` follows `client.call.createWebCall()` and prints the v3 connection payload: `call_id`, `access_token`, `transport`, `ice_servers`, and `expires_at`. Tag assignment paginates `GET /list-agent-versions/{agent_id}` when `--agent-version` is set, sends the complete current tag map with the `ETag` from the last read as `If-Match`, retries twice after a `412`, and verifies the selected tag with a final read. Dynamic variables on the selected tag are preserved unless variable flags are passed. Those flags merge by default; `--replace` replaces that tag's map. `calls update-live` supports `override_dynamic_variables`, `metadata`, `data_storage_setting`, `additional_context`, and `trigger_response`, and returns the API's `{ "success": true }` response. `chats record-message` disables automatic retries because an SMS chat sends before it records; a retry after an uncertain failure can send the SMS twice, so read the chat before retrying with the same `--idempotency-key`.

## Staying current with Retell

Three checks make a new Retell release visible instead of silent:

- Dependabot opens a weekly `fix(deps)` pull request when `retell-sdk` or `twilio` publishes a version (`.github/dependabot.yml`).
- `src/providers/retell/sdk-coverage.test.ts` lists every method on every SDK resource. A method that is neither mapped to an existing `vac` command nor listed as not exposed, with a reason, fails CI on that pull request.
- Flag enums such as `--voice-provider`, `--number-provider` and `--data-storage-setting` are checked against the SDK's own types with `satisfies Record<..., true>`, so a value the SDK adds or removes fails `npm run typecheck`. `--transport` is the exception: the SDK types it as a free string and documents `TLS`, `TCP` and `UDP`.

## Removed legacy contracts

| Removed contract | Current contract | CLI state |
| --- | --- | --- |
| `GET /list-agents` | `POST /v2/list-agents` | Not called; legacy response fallback removed |
| `GET /list-chat-agents` | `POST /v2/list-agents` with `channel: "chat"` | Not called; legacy response fallback removed |
| `POST /v2/list-calls` | `POST /v3/list-calls` | Not called; only the current paginated response is accepted |
| `GET /list-chat` | `POST /v3/list-chats` | Not called; only the current paginated response is accepted |
| Legacy unversioned resource list endpoints | The versioned SDK list endpoints above | Not called; shared pagination requires `items` |
| `GET /get-agent-versions/{agent_id}` | `GET /list-agent-versions/{agent_id}` | Not called |
| `GET /get-chat-agent-versions/{agent_id}` | `GET /list-agent-versions/{agent_id}` | Not called |
| `POST /v2/create-web-call` | `POST /v3/create-web-call` | Called through `client.call.createWebCall()` |
| Legacy voice and chat publish endpoints | `POST /publish-agent-version/{agent_id}` | Not called |
| `Update Call` for ongoing calls | `PATCH /v2/update-live-call/{call_id}` | Live overrides use the current endpoint; persisted ended-call updates remain separate |
| Multi-prompt Retell LLM `states` | Conversation flow nodes | Not sent on LLM create/update or read from LLM retrieve. `--state` and import `tools.states` are rejected locally with `DEPRECATED_RETELL_PAYLOAD` |

The old endpoint names above are migration history only. They are not present in executable CLI code.

## Current payload behavior

- Phone number assignments use weighted `inbound_agents` and `outbound_agents` arrays. A single agent becomes a one-entry array with weight `1`.
- Single-agent phone number assignments can include `agent_version` as a numeric version or environment tag through the paired `--inbound-agent-version` and `--outbound-agent-version` flags.
- Multilingual agents use explicit locale arrays such as `["en-US", "es-ES"]`. The removed scalar `"multi"` value is not supported.
- Voice and chat analysis use `post_call_analysis_data` and `post_chat_analysis_data`. Create and update commands reject `analysis_summary_prompt`, `analysis_successful_prompt`, and `analysis_user_sentiment_prompt` locally with `DEPRECATED_RETELL_PAYLOAD` and resource-specific system-preset replacement shapes.
- Test case definitions use the SDK fields `name`, `user_prompt`, `metrics`, `response_engine`, `dynamic_variables`, `tool_mocks`, and `llm_model`.
- Test run results identify jobs with `test_case_job_id` and expose `result_explanation`; removed local `test_run_id` and `metric_results` shapes are not supported.
- Model and resource types come from the pinned SDK instead of local legacy unions.

## Official migration references

- [Agent list endpoint migration](https://docs.retellai.com/deprecation-notice/2026/07-31_agent_list_endpoints)
- [Versioned list endpoint migration](https://docs.retellai.com/deprecation-notice/2026/06-15_legacy_list_endpoints)
- [Unified list-agent-versions migration](https://docs.retellai.com/deprecation-notice/2026/09-15_get_agent_versions)
- [Unified publish endpoint migration](https://docs.retellai.com/deprecation-notice/2026/07-20_agent_version_endpoints)
- [Update Call restriction and Update Live Call migration](https://docs.retellai.com/deprecation-notice/2026/08-31_update_call_ended_calls_only)
- [Weighted phone number agent fields](https://docs.retellai.com/deprecation-notice/2026/03-31_phone_number_agent_fields)
- [Current Update Phone Number API](https://docs.retellai.com/api-references/update-phone-number)
- [Multilingual locale arrays](https://docs.retellai.com/deprecation-notice/2026/07-31_legacy_multilingual_setting)
- [Current Update Live Call API](https://docs.retellai.com/api-references/update-live-call)
- [Rerun Call Analysis API](https://docs.retellai.com/api-references/rerun-call-analysis)
- [Rerun Chat Analysis API](https://docs.retellai.com/api-references/rerun-chat-analysis)
- [Create Campaign API](https://docs.retellai.com/api-references/create-campaign)
- [Agent Handbook configuration (legacy inputs end 2026-12-23)](https://docs.retellai.com/deprecation-notice/2026/12-23_legacy_handbook_config)
- [Multi-prompt agents (creation ends 2026-12-15, editing ends 2027-02-01)](https://docs.retellai.com/deprecation-notice/2026/12-15_multi_prompt_agents)
- [Legacy model fields replaced by model_config (2027-01-31)](https://docs.retellai.com/deprecation-notice/2027/01-31_legacy_model_fields)
- [Retell deprecations and breaking changes](https://docs.retellai.com/deprecation-notice/overview)

## Verification

```bash
npm view retell-sdk version
npm ls retell-sdk --depth=0
npm run typecheck
npm test
npm run test:live:retell
```

The live smoke test reads Retell configuration from `.env`, calls the current voice-agent list contract, and never prints sensitive values.
