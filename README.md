# Personal Agent Harness

A local-first plan for improving verified software development with free-tier and locally runnable coding models, while keeping additional spending at zero.

This repository currently contains the project specification and an implementation roadmap. It does not yet contain a working harness or measured model results.

- [Project specification](personal-agent-harness.md)
- [Architecture critique and prioritized improvements](project-review-and-improvements.md)
- [Ten sequential build prompts](prompt.md)

Start with prompt 1. Each prompt has an observable acceptance gate and uses the previous prompt's committed result as its input. Model availability, pricing, quotas, and tool support must be checked in the environment where the harness will run.
