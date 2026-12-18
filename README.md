# Personal Agent Harness

A local-first plan for improving verified software development with free-tier and locally runnable coding models, while keeping additional spending at zero.

This repository contains a personal-first TypeScript/Node.js harness and its implementation roadmap. It is optimized for the developer's own Windows/OpenCode workflow; its live measurements are local observations, not general claims about free models, paid tiers, or other harnesses.

- [Project specification](personal-agent-harness.md)
- [Architecture critique and prioritized improvements](project-review-and-improvements.md)
- [Ten sequential build prompts](prompt.md)
- [Prompt 1 feasibility audit](docs/feasibility.md)
- [Version 1 task and run contracts](docs/contracts.md)
- [Prompt 2 implementation](docs/implementation.md)

Prompt 1 is complete as an environment audit and contract draft. Prompt 2 provides the local CLI and fake adapter core. Prompt 3 adds the read-only model eligibility gate and short-lived cache. Prompt 4 adds the OpenCode adapter behind that gate. Prompt 5 adds detached worktree execution, scope checks, and explicit permission events. Prompt 6 adds independent verification and bounded repair. Prompt 7 adds a reproducible paired evaluation runner with synthetic mode. Prompt 8 adds bounded context manifests, selective skill loading, cache invalidation, and ablation accounting. Prompt 9 adds transparent routing, evidence thresholds, and explicit Codex escalation records with Codex execution disabled until its interface is verified. Prompt 10 adds provenance-preserving SQLite history queries and the final measured results. The dashboard is deferred until repeated CLI use justifies it.

The personal next phase is tracked in [docs/next-steps.md](docs/next-steps.md). Every provider-facing change requires a live free-route check and every retained optimization must work on this developer's real task history.

The additive scope ledger is [docs/scope-leftovers.md](docs/scope-leftovers.md); it lists unfinished, blocked, unmeasured, and intentionally deferred requirements from the original project scope without removing any existing goal.

Phase 1 has a five-task personal baseline: Direct OpenCode verified 4/5 tasks in 166,220 ms; the Harness verified 5/5 in 168,005 ms. This is local evidence for this setup only.
