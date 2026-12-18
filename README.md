# Personal Agent Harness

A local-first plan for improving verified software development with free-tier and locally runnable coding models, while keeping additional spending at zero.

This repository currently contains the project specification and an implementation roadmap. It does not yet contain a working harness or measured model results.

- [Project specification](personal-agent-harness.md)
- [Architecture critique and prioritized improvements](project-review-and-improvements.md)
- [Ten sequential build prompts](prompt.md)
- [Prompt 1 feasibility audit](docs/feasibility.md)
- [Version 1 task and run contracts](docs/contracts.md)
- [Prompt 2 implementation](docs/implementation.md)

Prompt 1 is complete as an environment audit and contract draft. Prompt 2 provides the local CLI and fake adapter core. Prompt 3 adds the read-only model eligibility gate and short-lived cache. Prompt 4 adds the OpenCode adapter behind that gate. Prompt 5 adds detached worktree execution, scope checks, and explicit permission events. Prompt 6 adds independent verification and bounded repair. Prompt 7 adds a reproducible paired evaluation runner with synthetic mode. Prompt 8 adds bounded context manifests, selective skill loading, cache invalidation, and ablation accounting. Prompt 9 adds transparent routing, evidence thresholds, and explicit Codex escalation records with Codex execution disabled until its interface is verified. Prompt 10 adds provenance-preserving SQLite history queries and the final measured results. The dashboard is deferred until repeated CLI use justifies it.

The next gates are tracked in [docs/next-steps.md](docs/next-steps.md). Gate 1 is a corrected held-out direct-versus-harness live baseline; no performance claim is accepted without it.
