# Changelog

## [0.12.1](https://github.com/vanducng/voice-agent-cli/compare/v0.12.0...v0.12.1) (2026-12-22)


### Bug Fixes

* **deps:** bump twilio from 6.1.2 to 6.4.1 ([900964b](https://github.com/vanducng/voice-agent-cli/commit/900964be9f7cd9e3b0672d6ad504bec4acc32419))
* **deps:** bump twilio from 6.1.2 to 6.4.1 ([d79ecde](https://github.com/vanducng/voice-agent-cli/commit/d79ecdefcabe226a0647ca7cb22b96e43e982846))

## [0.12.0](https://github.com/vanducng/voice-agent-cli/compare/v0.11.2...v0.12.0) (2026-12-13)


### Features

* **retell:** support retell-sdk 6.2.28 campaigns and guard against SDK drift ([#44](https://github.com/vanducng/voice-agent-cli/issues/44)) ([5015a4c](https://github.com/vanducng/voice-agent-cli/commit/5015a4c6c612b28fb7d82a7b1b40ded3326ed00b))

## [0.11.2](https://github.com/vanducng/voice-agent-cli/compare/v0.11.1...v0.11.2) (2026-12-10)


### Miscellaneous Chores

* release 0.11.2 ([#41](https://github.com/vanducng/voice-agent-cli/issues/41)) ([bfd15ec](https://github.com/vanducng/voice-agent-cli/commit/bfd15ecaab8d3bc1983d1b80e231b6f88af55f7a))

## [0.11.1](https://github.com/vanducng/voice-agent-cli/compare/v0.11.0...v0.11.1) (2026-11-10)


### Bug Fixes

* **twilio:** match call endpoints inside SIP URIs ([#34](https://github.com/vanducng/voice-agent-cli/issues/34)) ([f4dac49](https://github.com/vanducng/voice-agent-cli/commit/f4dac493dce3353e803923a0ae59dac84533812c))

## [0.11.0](https://github.com/vanducng/voice-agent-cli/compare/v0.10.0...v0.11.0) (2026-11-10)


### ⚠ BREAKING CHANGES

* **retell:** llms create and update reject the deprecated top-level model fields in --file bodies; use model_config instead. --model and --s2s-model can no longer be combined.

### Bug Fixes

* **retell:** send model_config and pin retell-sdk 6.2.19 ([#35](https://github.com/vanducng/voice-agent-cli/issues/35)) ([a5c2107](https://github.com/vanducng/voice-agent-cli/commit/a5c2107944513bb6b37d1de87d3ebdd073f6f331))

## [0.10.0](https://github.com/vanducng/voice-agent-cli/compare/v0.9.0...v0.10.0) (2026-10-09)


### Features

* **twilio:** add a Twilio provider for numbers, trunks, calls, and diagnostics ([#32](https://github.com/vanducng/voice-agent-cli/issues/32)) ([abe40a3](https://github.com/vanducng/voice-agent-cli/commit/abe40a3c77681027e35ab4c113a2715a0c5d400d))

## [0.9.0](https://github.com/vanducng/voice-agent-cli/compare/v0.8.0...v0.9.0) (2026-10-06)


### Features

* **retell:** set agent tag dynamic variables ([1ca5fa0](https://github.com/vanducng/voice-agent-cli/commit/1ca5fa0ff4de29c753cc2225e2d8709203a58c35))

## [0.8.0](https://github.com/vanducng/voice-agent-cli/compare/v0.7.4...v0.8.0) (2026-09-29)


### ⚠ BREAKING CHANGES

* **retell:** calls create-web follows POST /v3/create-web-call and prints the connection payload (call_id, access_token, transport, ice_servers, expires_at).

### Features

* **retell:** pin retell-sdk 6.0.1 ([7ad0d87](https://github.com/vanducng/voice-agent-cli/commit/7ad0d87dcf57989d494bbc9a42a99f03cb738b5b))

## [0.7.4](https://github.com/vanducng/voice-agent-cli/compare/v0.7.3...v0.7.4) (2026-09-17)


### Bug Fixes

* **docs:** bump astro to 7.3.3 ([#27](https://github.com/vanducng/voice-agent-cli/issues/27)) ([4e73a90](https://github.com/vanducng/voice-agent-cli/commit/4e73a9080f0449f3d4ccd7c1472ddafea942e106))

## [0.7.3](https://github.com/vanducng/voice-agent-cli/compare/v0.7.2...v0.7.3) (2026-09-17)


### Bug Fixes

* **deps:** bump vitest to 4.1.11 ([#25](https://github.com/vanducng/voice-agent-cli/issues/25)) ([1e4fc14](https://github.com/vanducng/voice-agent-cli/commit/1e4fc14b38f33d6bf382c41fca2da83a2274efa2))

## [0.7.2](https://github.com/vanducng/voice-agent-cli/compare/v0.7.1...v0.7.2) (2026-09-17)


### Bug Fixes

* **release:** wait for npm registry replication after publish ([#23](https://github.com/vanducng/voice-agent-cli/issues/23)) ([f51e2e5](https://github.com/vanducng/voice-agent-cli/commit/f51e2e536bcf17d79804407c7f869411e477ed74))

## [0.7.1](https://github.com/vanducng/voice-agent-cli/compare/v0.7.0...v0.7.1) (2026-09-08)


### Bug Fixes

* **deps:** bump nanoid to 3.3.18 ([#21](https://github.com/vanducng/voice-agent-cli/issues/21)) ([276c348](https://github.com/vanducng/voice-agent-cli/commit/276c34860be4b9b7a9e55fafeec58b5024aa9f90))

## [0.7.0](https://github.com/vanducng/voice-agent-cli/compare/v0.6.2...v0.7.0) (2026-09-08)


### ⚠ BREAKING CHANGES

* **retell:** `agents versions` and `chat-agents versions` now return the paginated `{ items, has_more, pagination_key }` envelope of version summaries instead of a top-level array of full agent objects.

### Features

* **retell:** list agent versions through GET /list-agent-versions ([#19](https://github.com/vanducng/voice-agent-cli/issues/19)) ([278b344](https://github.com/vanducng/voice-agent-cli/commit/278b3447a15665df5f064d3399823df75e0e27fd))

## [0.6.2](https://github.com/vanducng/voice-agent-cli/compare/v0.6.1...v0.6.2) (2026-07-30)


### Bug Fixes

* **retell:** harden agent mutation workflows ([#17](https://github.com/vanducng/voice-agent-cli/issues/17)) ([2b94f28](https://github.com/vanducng/voice-agent-cli/commit/2b94f28beea66402b477c80d9b0fdd346f1369bb))

## [0.6.1](https://github.com/vanducng/voice-agent-cli/compare/v0.6.0...v0.6.1) (2026-07-29)


### Bug Fixes

* **release:** auto-merge green release PRs ([#14](https://github.com/vanducng/voice-agent-cli/issues/14)) ([6b79b1c](https://github.com/vanducng/voice-agent-cli/commit/6b79b1cd884eab0147d199064d026d621f4380a7))
* **release:** resolve generated PR without search ([#16](https://github.com/vanducng/voice-agent-cli/issues/16)) ([fac56a7](https://github.com/vanducng/voice-agent-cli/commit/fac56a75acf6c752f4a8fe60a5c18050bed6f016))

## [0.6.0](https://github.com/vanducng/voice-agent-cli/compare/v0.5.0...v0.6.0) (2026-07-28)


### Features

* **retell:** support tagged phone bindings ([#12](https://github.com/vanducng/voice-agent-cli/issues/12)) ([9e3b5b2](https://github.com/vanducng/voice-agent-cli/commit/9e3b5b2c083dc58086a39dc4031f9e1c069d053d))

## [0.5.0](https://github.com/vanducng/voice-agent-cli/compare/v0.4.0...v0.5.0) (2026-07-28)


### Features

* **retell:** support agent environment tags ([#10](https://github.com/vanducng/voice-agent-cli/issues/10)) ([8bd68c8](https://github.com/vanducng/voice-agent-cli/commit/8bd68c86f2be93f18b558ac597d7e4f75e3e87f6))

## [0.4.0](https://github.com/vanducng/voice-agent-cli/compare/v0.3.0...v0.4.0) (2026-07-27)


### Features

* **retell:** add current analysis and live call operations ([#7](https://github.com/vanducng/voice-agent-cli/issues/7)) ([967d048](https://github.com/vanducng/voice-agent-cli/commit/967d0480aeb6cc83e78c61d52dcd1ceb1befb804))
* **skill:** rename bundled skill to voice-agent ([#5](https://github.com/vanducng/voice-agent-cli/issues/5)) ([d4741fc](https://github.com/vanducng/voice-agent-cli/commit/d4741fc2edbee8c5dcc468fa41fcd732df21dcd8))


### Bug Fixes

* **voice-agent:** prefer saved login authentication ([#6](https://github.com/vanducng/voice-agent-cli/issues/6)) ([cae3015](https://github.com/vanducng/voice-agent-cli/commit/cae3015c2539e0ec665c10bb8e2041713b214852))
