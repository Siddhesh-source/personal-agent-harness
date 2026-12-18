# Context budget skill v1.0.0

Use a small, explicit context set. For each item, state why it is relevant, retain its source hash, estimate tokens, and stop at the configured budget. Prefer the changed file, the named symbol, and the nearest protected test. Do not load an entire repository or a library of skills.

Authoritative sources:

- Node.js `22.20.0` file APIs: https://nodejs.org/api/fs.html
- TypeScript `5.7.2` compiler behavior: https://www.typescriptlang.org/docs/handbook/compiler-options.html

This skill is experimental. It addresses prompt 7's observed harness latency overhead; it is not evidence of improved task quality until the ablation runner reports held-out results.
