# Feasibility gate: 18 December 2026

Scope: this Windows machine and the current OpenCode project/account. This is a snapshot, not a permanent model recommendation or a coding benchmark. No application code has been built.

## Environment evidence

| Component | Observed result | Evidence and use decision |
|---|---|---|
| OS | Windows x86-64 | `codex doctor --summary --ascii`; supported CLI host for the first slice |
| Node.js | `v22.20.0`; `node --version` exited 0 | Available for a TypeScript/Node CLI |
| npm | `10.9.3`; `npm --version` exited 0 | Available; no package installation was performed |
| Git | `2.51.0.windows.2`; `git status` exited 0 in this repository | Available for revision pinning and worktrees |
| OpenCode | `v2.6.3`; CLI help, auth list, model list and read-only `/api/model` request succeeded | One OpenCode account is connected; use this exact version for adapter probing. [CLI](https://opencode.ai/docs/cli/), [API](https://opencode.ai/docs/build/api) |
| Codex CLI | `0.178.0`; `codex login status` says logged in using ChatGPT | Installed, but no Codex model call was made. `codex doctor` reported 21 OK, 6 notes, 4 warnings, 0 failures and a degraded Windows sandbox. Keep premium escalation disabled. [CLI reference](https://developers.openai.com/codex/cli/reference/) |
| CPU | AMD Ryzen 7 7435HS, 8 cores / 16 logical processors | `Win32_Processor`; suitable for orchestration, not evidence of local model speed |
| RAM | 25,439,199,232 bytes (~23.69 GiB) | `Win32_ComputerSystem`; local model fit still needs a measured load/latency probe |
| GPU | NVIDIA GeForce RTX 3050 A Laptop GPU, 4,094 MiB VRAM, driver 591.66 | `nvidia-smi`; no large local coding model is assumed to fit |
| Local inference | No `ollama`, `lms`, or `vllm` command found; no listener on `127.0.0.1:11434`, `:1234`, or `:8000` | No local serving route available today. Other ports/installations were not exhaustively searched. [OpenCode local discovery](https://opencode.ai/docs/models/) |

## Account-visible free-tier catalog

`opencode models` returned 181 selectable IDs. The current project's read-only `GET /api/model` response reported the following ten `opencode` models as enabled, with at least one catalog cost entry and **zero input and output values in every such entry**. Nine are marked `active`; SubQ Savant is marked `beta`. All ten reported `capabilities.tools=true`. Catalog limits and capabilities are declarations, not measured reliability.

| Exact selector | Catalog status | Catalog context / output tokens |
|---|---|---:|
| `opencode/big-pickle` | active | 200,000 / 32,000 |
| `opencode/deepseek-v4.1-flash-free` | active | 200,000 / 32,000 |
| `opencode/flint-v1.1-free` | active | 262,144 / 262,144 |
| `opencode/hy4-flash-free` | active | 1,048,576 / 65,536 |
| `opencode/iceman-free` | active | 262,144 / 131,072 |
| `opencode/mimo-v2.6-flash-free` | active | 200,000 / 32,000 |
| `opencode/muse-ember-1.1-free` | active | 1,048,576 / 270,000 |
| `opencode/nemotron-3.5-lightning-free` | active | 262,144 / 262,144 |
| `opencode/nemotron-3.5-super-vl-free` | active | 1,048,576 / 131,072 |
| `opencode/subq-savant-1.4-free` | beta | 4,194,304 / 4,194,304 |

The [OpenCode model documentation](https://opencode.ai/docs/models/) says availability is project-specific and a model's variants and capabilities must be selected from the current catalog. Its `free` classification alone means zero input price, so this audit also checked the output field. The [Console model documentation](https://opencode.ai/docs/console/models/) explicitly calls the selected DeepSeek route free on OpenCode **for a limited time**, says free-tier chat models require OpenCode, and lists provider privacy conditions. Free status can change; the future harness must recheck before each real task. Do not infer that every zero-cost catalog item is permanently free or available in another account.

### Selected candidate and live probe

- Candidate: `opencode/deepseek-v4.1-flash-free` through OpenCode v2.6.3, selected by exact ID. Catalog: enabled/active; input, output, cache-read and cache-write fields all `0`; tool support declared; text and image input, text output declared; context 200,000, output 32,000; variants `low`, `high`, `max` declared.
- Zero-extra-spend evidence before the call: the official Console page explicitly describes this route as free for a limited time, and the live account catalog showed zero input and output cost. No paid fallback selector was used.
- Command: `opencode run --standalone --model opencode/deepseek-v4.1-flash-free --format json "Reply exactly READY. Do not use tools."`
- Observed: exit 0; one `step_start`, one `text` with `READY`, one `step_finish` with `reason=stop`; approximately 6.0 seconds wall time; reported `cost: 0`, input 10,102 tokens, output 3, reasoning 24, cache read 2,560, cache write 0. The CLI does not label the `cost` unit in this event, so the event value is retained as a raw provider value. A single call does not establish a hard quota or future price.
- No tool call, repository edit, variant, cancellation, or long-context request was exercised. The observed input count includes OpenCode's own instructions and is not comparable to the three-word answer alone.

**Decision:** GO for a small, nonconfidential OpenCode adapter experiment using this exact hosted free-tier selector, with a fresh eligibility check before every run. NO-GO for claiming this route is open source: an authoritative license for the exact served model/version was not verified. NO-GO for automatic Codex or paid-provider fallback. NO-GO for local inference until a serving stack and hardware fit probe exist. All other listed models remain unprobed candidates.

## Validation performed

- Local CLI help/version/status commands exited successfully for Node, npm, Git, OpenCode and Codex; Codex Doctor's warnings are recorded above rather than marked as passes.
- One exact-model OpenCode smoke request completed with the observed JSONL and raw cost value above. No paid model was called.
- A read-only assertion against the live catalog checked all ten listed IDs, zero input/output values, enabled flags, selected-model limits and variants, and status counts. The first assertion caught the SubQ `beta` status; this document was corrected and the assertion passed on rerun.
- The contract review checked all four terminal outcomes, provenance variants, state transitions, and 18 specified boundary cases. These are specification checks; runtime boundary tests belong to prompt 2 and later.
- All six linked official documentation pages returned HTTP 200 in gstack's browser on this date.

## Interface and control boundary

| Capability | Evidence on installed versions | Current classification |
|---|---|---|
| Model discovery | `opencode models`; read-only `opencode api GET /api/model` returned enabled IDs, catalog prices, variants, limits, capabilities | Observed; cache only briefly and recheck |
| Exact model selection | `opencode run --model provider/model#variant` documented in local help; exact unvaried selector worked in smoke | Observed for one model; variants untested |
| Streaming events and usage | `opencode run --format json` emitted JSONL with start/text/finish and tokens/cost | Observed for one simple request; event completeness under errors unknown |
| Cancellation | No CLI `session cancel` command in v2.6.3 help; outer process termination is possible on Windows but not yet tested | Agent cancellation semantics unknown; outer process stop is a future implementation contract |
| Hard wall-clock limit | Not supplied by the agent CLI; an outer process supervisor can terminate it | Design-enforceable later, not currently implemented |
| Hard provider-request/token/quota limit | No per-run enforceable limit or remaining-quota conversion verified | Unavailable; never claim it is enforced |
| Tool permissions | [OpenCode permissions](https://opencode.ai/docs/permissions/) documents ordered allow/ask/deny rules. Default external-directory access needs deliberate restriction | Documented; effective rules and shell/path behavior not yet probed |
| Codex CLI | `codex exec --json`, model selection, sandbox, approval flags shown by local help; login worked | Interface visible; no event/cost/cancellation probe or subscription allowance proof |
| Privacy and license | Console documents limited-time free offers and differing retention terms; no authoritative license found for the exact served DeepSeek candidate | Privacy terms known for selected route; open-source status unknown |

## Unknowns and next gate

Before prompt 2's fake adapter becomes a real executor, verify the exact API or CLI event contract under provider error and cancellation; prove effective permission rules against a harmless test project; determine whether account-level budget/auto-recharge controls can prevent a paid fallback; check current price and availability again. Obtain an authoritative license for any candidate that will be described as open source. Keep account identifiers, credentials, organization IDs and raw authenticated responses out of the repository.
