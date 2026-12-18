# Personal Agent Harness

## 1. Project context

Build a local, personal AI-assisted software development system that combines existing coding agents, optimizes free models, tracks resource usage, and preserves the developer's understanding and ownership of the software being built.

AI should perform most implementation work. The developer should remain responsible for consequential engineering decisions, understand important concepts in context, and be able to explain, debug and extend the resulting system. Writing routine code manually is not a goal.

The system should improve with use: successful approaches, failures, model settings, skill effectiveness and developer knowledge should become reusable evidence for future tasks.

## 2. Non-negotiable requirements

- **Zero additional monetary expenditure.** Use existing Codex subscription access, explicitly free model providers through OpenCode, and local computation. Never silently fall back to paid APIs or enable additional paid usage.
- **Maximum practical free-model performance.** Model selection, settings, task instructions, relevant skills, repository context and verification must be deliberately optimized and tested. Do not simply connect a free model with default settings and assume adequate performance.
- **Minimum overhead.** Avoid unnecessary model calls, repeated context, redundant tools, excessive instructions and multiple agents doing the same work.
- **Research-grade skills.** Use authoritative sources and independently tested examples. Do not treat random online skill collections or AI-generated instructions as trusted knowledge.
- **Engineering ownership.** Surface important concepts, alternatives, trade-offs and failure conditions. Let the developer make informed decisions without interrupting routine work.
- **Verified quality.** Saving tokens must never justify accepting incorrect, insecure or untested code.
- **Measurable improvement.** Record outcomes and evaluate whether changes actually improve performance or reduce resource consumption.
- **Local-first operation.** Keep usage history, decisions, skills and learning records locally. Avoid unnecessary hosted infrastructure.
- **Plain communication.** Explain findings clearly, without unnecessary jargon. Introduce technical terms when they are genuinely useful and explain their significance.

## 2A. Personal-first operating contract

This is a private, works-for-me system. Its target is the developer's actual repositories, machine, installed tools, available accounts, preferences, and ownership needs. It is not a general benchmark, a public leaderboard, a claim that free models outperform paid tiers, or a universal recommendation for other developers.

- Optimize for this developer's verified workflow before adding portability or generality.
- Treat every model, skill, setting, route, and threshold as local configuration until it works on this machine and this task history.
- Report results as personal observations with repository, revision, model, date, sample size, and limitations. Never generalize from them to all free models, paid tiers, or harnesses.
- Retain a change when it helps this developer's verified tasks without violating safety, ownership, latency, or zero-additional-spend preferences. It need not be globally optimal.
- Ask before changing personal defaults, escalation policy, retention, permissions, or context strategy. Preserve the previous configuration for rollback.
- Prefer a simple manual control that is useful now over an automatic policy that only looks broadly applicable.

## 3. Main workflow

1. Developer describes a feature, bug or engineering task.
2. Harness inspects relevant repository information and retrieves applicable skills, previous solutions and approved decisions.
3. Harness estimates task complexity, selects a suitable model and checks available resources.
4. Prepare concise instructions with expected behaviour, constraints, relevant files and acceptance criteria.
5. Surface consequential decisions and learning opportunities before implementation where possible.
6. Developer approves or modifies significant decisions; routine work proceeds within existing permissions.
7. Selected coding agent implements the task.
8. Local tools verify the result using tests, type checking, linting, builds and relevant security checks.
9. If verification fails, retrieve known solutions and attempt bounded repairs. Escalate to Codex only when justified and permitted.
10. Review important changes, identify unexpected decisions and record ownership evidence.
11. Save usage, outcomes, skill versions, decisions and lessons. Present recommendations for future improvements.

## 4. Coding agent integration

Use OpenCode for free-model execution and Codex for advanced reasoning, difficult debugging, critical review and reusable skill development. Allow manual switching and automatic recommendations. Use official supported authentication and interfaces; do not extract subscription credentials or bypass provider limits.

Provide a common interface for starting, resuming, cancelling and observing runs. Preserve model and session identifiers, execution status, available usage information and errors. Reuse existing agent capabilities instead of building another coding agent from scratch.

## 5. Free-model optimization

### Model profiles

Maintain a versioned profile for each available model: supported tasks, known weaknesses, available reasoning settings, context and output limits, instruction formats, tool compatibility, observed latency, verification success, retry frequency and resource usage. Record the provider and model version where available.

There is no universal best setting. Establish preferred settings per model and task category through repeatable tests. Only use settings actually supported by the integration.

### Task preparation

- Retrieve relevant code using file search, symbols, repository structure and recent changes.
- Supply precise requirements, existing conventions, boundaries and acceptance criteria.
- Break down tasks only when doing so improves reliability enough to justify additional calls.
- Reuse approved architecture and previous verified solutions rather than asking the model to rediscover them.
- Load only applicable skill sections and documentation.
- Prefer deterministic tools for search, formatting, compilation and calculations.
- Deduplicate repeated context, trim irrelevant logs and reuse summaries until relevant files change.

### Failure handling

Detect repeated errors, unnecessary rewrites, unauthorized file changes, dependency additions and attempts to weaken tests. Limit retries and distinguish provider failures from implementation failures. Escalate with a compact evidence bundle containing the requirement, relevant code, errors and attempted fixes. Record verified resolutions for reuse.

## 6. Research-grade skill library

Skills are reusable, task-specific instructions and references that improve coding-agent performance. They must be technically sound and demonstrably useful for the actual free models being used.

### Research sources

Prioritize official specifications, framework documentation and source code, established engineering literature, relevant research papers, mature open-source implementations and reputable engineering publications. Candidate sources include OWASP, PostgreSQL documentation, HTTP standards, Google SRE books, React documentation and W3C accessibility standards. Existing public agent skills may be evaluated as candidates, not automatically trusted. Check source dates, software versions, licensing and security.

### Skill structure

Use a compact core instruction file with optional references, examples and verification scripts. Keep evaluation material separate from instructions loaded during normal execution. Each skill should record:

- Purpose, applicability and situations where it should not be used.
- Essential implementation rules, alternatives and common failure modes.
- Traceable sources and relevant software versions.
- Correct and incorrect examples, where useful.
- Executable checks and independently defined acceptance criteria.
- Important concepts for the developer to understand.
- Version, evaluation results, compatible models and known limitations.

### Research and approval process

Discover existing resources; compare competing approaches; verify claims against authoritative sources; create concise instructions; test examples; compare model performance with and without the skill; test on unfamiliar tasks; review security and licensing; approve only when evidence supports use.

Maintain experimental, approved and retired states. Retest after significant model, framework or skill changes. Keep previous versions for rollback. Do not execute imported scripts without inspection and authorization.

### Efficient skill delivery

Keep short rules, detailed implementation guidance and deeper references separately retrievable. Select by task, stack, model and known failure patterns. Never load the entire library. Measure the cost of skill selection and instructions as part of total task consumption.

### Initial research priorities

Repository understanding, task planning, root-cause debugging, code review, test design, backend APIs, database schema design, transactions and concurrency, authentication, authorization, application security, frontend implementation and design, performance analysis, architecture decisions and failure recovery.

## 7. Developer ownership and learning

Focus on transferable engineering knowledge, not routine syntax or boilerplate. Identify important concepts based on correctness, security, architectural impact, failure complexity, transferability and the developer's existing understanding.

Before consequential decisions, explain the problem, realistic alternatives, trade-offs, recommendation and failure conditions. Record the selected approach and rationale. After implementation, connect the explanation to actual files, functions, tests and execution paths. Detect important decisions introduced unexpectedly during implementation.

Provide contextual learning material covering first principles, project relevance, authoritative reading, common mistakes and small practical experiments. Prioritize databases, concurrency, networking, operating systems, security, architecture, reliability, testing, performance and AI engineering.

Track understanding using explain-back, failure prediction, debugging and small modifications when useful. Reading an explanation alone is not proof of mastery. Avoid mandatory quizzes for routine tasks. Allow noncritical learning to be deferred; unresolved critical correctness or security issues must block release approval.

Maintain ownership debt: important concepts and decisions that still require understanding or review. Reuse demonstrated knowledge across projects rather than repeatedly teaching the same material.

## 8. Budget and usage controls

Track money, model requests, reported tokens, subscription allowances, provider quotas, execution time and repair attempts separately. Existing subscription consumption is not the same as additional cash expenditure.

Support per-task and per-provider limits, timeouts, bounded retries, quota-aware scheduling and explicit premium escalation approval. Fail closed when a provider's free status cannot be established. If an external agent does not expose precise usage or enforceable token limits, show the limitation and use conservative controls where possible.

Record reported, estimated and unavailable usage distinctly. Missing values must never be interpreted as zero. Avoid double counting cached or reasoning tokens when providers include them in other totals. Do not claim remaining subscription allowance from token totals unless the provider supplies a valid conversion.

## 9. Local database and historical retrieval

Use SQLite initially, with full-text search for historical text. Store structured records for numerical analysis and an append-only event history for auditing. Store references to repository revisions and files instead of duplicating entire repositories. Exclude credentials and sensitive content from logs; support retention and deletion.

| Record | Purpose |
|---|---|
| Projects and tasks | Requirements, repository, task category and status |
| Agent runs and model requests | Model, settings, timestamps, tokens, latency, cost and outcome |
| Tool calls and events | Execution history and errors |
| Provider quotas and budget policies | Resource limits and observed allowance information |
| Context snapshots | Revision, hashes, size and selected context |
| Verification results | Tests, builds, failures and acceptance evidence |
| Model profiles and configurations | Supported settings and measured performance |
| Skills, versions and usage | Research sources, selected instructions and compatibility |
| Skill and prompt evaluations | Comparative performance and token consumption |
| Verified solutions and failure patterns | Reusable fixes and recurring mistakes |
| Decisions and concepts | Engineering choices and project-linked knowledge |
| Learning evidence | Demonstrated understanding and ownership debt |
| Benchmarks and experiments | Repeatable comparisons and results |
| Insights and optimization history | Recommendations, evidence and approved changes |

Use SQL for calculations and full-text search for relevant historical records. Use a model only when interpreting results or handling questions that ordinary queries cannot answer. If natural-language queries generate SQL, restrict execution to validated read-only queries with resource limits.

Example questions: Which tasks consume the most Codex allowance? Which free model performs best on database tasks? Which skills improve success relative to their token cost? Which errors keep recurring? Which concepts remain poorly understood? Is the harness outperforming direct OpenCode usage?

## 10. Dashboard and recommendations

Provide views for usage, budgets, model performance, task outcomes, skill effectiveness, historical insights and developer ownership.

Track additional expenditure, reported and estimated tokens, requests, available quotas, latency, retries, first-pass verification success, completed tasks, tokens per verified task, premium escalation rate, skill usage, repeated failures and unresolved ownership debt. Include failed attempts and preparation overhead in efficiency calculations.

Generate evidence-backed suggestions such as shortening ineffective instructions, switching models for particular tasks, reusing known fixes, reducing duplicate context, improving acceptance tests or revisiting important concepts. Show supporting records, sample size, expected benefit, uncertainty and measured results after adoption. Do not automatically change policies without approval initially.

## 11. Evaluation and continuous improvement

Compare direct OpenCode execution against the harness under equivalent conditions. Also compare free models with and without skills, different instruction formats, context sizes and supported settings. Use fixed repository revisions, independent acceptance tests and unfamiliar tasks. Repeat runs where quotas permit; report sample sizes and uncertainty. Avoid evaluating a skill only on examples used to create it.

Primary measures:

- Verified task success and first-pass success.
- Total resources per verified task, including failed runs and preparation.
- Additional monetary expenditure and premium usage.
- Time to complete a task and number of repairs.
- Code quality, regressions and security findings.
- Developer ability to explain, debug and extend important components.

Preserve quality and ownership while reducing consumption. Use historical results to recommend better routing, skills and settings. Do not confuse adaptive selection with training the underlying model.

## 12. Technical architecture

Start as a local TypeScript/Node.js application with clear internal modules. Use official Codex and OpenCode interfaces, SQLite, Git, existing compilers and test runners, and local file search. Add structured validation and logging as needed. Build a small React dashboard and local backend only after the core workflow works. Use streaming events for live progress when needed.

Core modules: agent adapters; task execution and state; budget controls; model selection and configuration; context preparation; skill research and retrieval; verification; ownership and learning; telemetry; database and historical search; analytics and recommendations; user interface.

Use isolated working directories where appropriate, explicit permissions, protected acceptance tests and human approval for sensitive operations. Git worktrees are useful for separating changes but are not security sandboxes. Treat repository content, retrieved documentation and external skills as untrusted input. Never allow them to override permissions or budget rules.

## 13. Implementation phases

| Phase | Deliverable |
|---|---|
| 1. Foundation | Agent adapters, manual switching, task lifecycle, cancellation, event logging and SQLite storage |
| 2. Performance baseline | Repeatable tasks, independent tests, available usage collection, baseline comparisons and budget controls |
| 3. Skill and model optimization | Initial researched skills, selective retrieval, model profiles, tested settings, context preparation and bounded repairs |
| 4. Ownership | Significant decision detection, approval, contextual learning, code-linked explanations and learning evidence |
| 5. Dashboard and insights | Usage views, historical retrieval, skill performance and evidence-backed recommendations |
| 6. Continuous improvement | Verified solution reuse, controlled routing improvements, skill version comparisons and real-project evaluation |

These phases describe delivery order, not fixed deadlines. The first useful version should be small enough to test on real work without waiting for every advanced feature.

## 14. Scope boundaries

Do not initially build a new IDE, a coding agent from scratch, a multi-agent framework, a vector database, cloud infrastructure, model training, or a marketplace for skills. Do not introduce paid services. Add components only when they solve a demonstrated problem.

## 15. Open questions and limitations

- Verify actual Codex and OpenCode interfaces, authentication, supported settings, usage reporting and quota visibility before implementation.
- Free model availability and provider policies can change. No permanent availability or exact allowance is assumed.
- External agents may control their own internal context and model calls, limiting the harness's ability to optimize or measure every request.
- No skill, model setting or routing strategy is considered optimal until tested. The initial research sources and implementation choices are proposals, not completed evaluations.
- Balance learning interruptions against productivity through actual use. Significance detection and assessment of understanding will be imperfect.

## 16. Definition of success

The personal agent harness delivers useful, verified software with zero additional spending, makes free models more effective through measured improvements, reduces unnecessary premium usage, provides trustworthy historical usage insights, and enables the developer to retain meaningful engineering ownership without manually writing routine code.
