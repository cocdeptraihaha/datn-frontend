<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Commit rules

- Never add a `Co-Authored-By: Claude` trailer or any Claude/AI attribution to commit messages or PR descriptions.
- Do not change git `user.name` / `user.email`, and only commit or push when the user asks.

## DATN test retention

Keep permanent tests only for core functions in the approved DATN metric (currently F-01 through F-21 in `tailieu/02-cam-ket-metric/Metric.docx`), including their failure paths, tenant isolation and permissions. Before adding a case, identify the distinct regression it would catch. Reuse or extend an existing case if it already exercises that behavior. Combine equivalent inputs in a parameterized test and keep only representative values and meaningful boundaries. Avoid repeating the same assertion across layers unless each layer catches a different failure. Explain any net increase in permanent cases in the handoff.

For non-core changes, create temporary cases, run them and record the result. Once all temporary cases pass, remove those cases and their temporary fixtures before committing and rerun the affected permanent suite. If any case fails or cannot run, retain the reproducer locally and report the blocker. Never discard a failing test to obtain a green run.

## DATN shared project memory

For DATN frontend work, use OpenCode from the workspace root with `--model fpt/GLM-5.3-Flash`. Follow the workspace role and approval rules.

When this checkout is inside DATN, read the [vault handbook](../Obsidian/00-Bat-dau/Bo-nho-agent.md) and follow the workspace [AGENTS.md](../AGENTS.md); when cloning only this repo, read [docs/AGENT_CONTEXT.md](docs/AGENT_CONTEXT.md).

## R12 frontend simplification

For R12 work, read the [R12 plan and progress log](docs/FRONTEND_SIMPLIFICATION_R12.md) before editing. Include the current phase, allowed paths, reading task and acceptance checks in each worker brief. Follow G0–G8 in order. Require a documented product pilot review before G2. Stop on failed checks or unapproved scope changes, record evidence and resume from the last verified phase. File and line counts are never targets. This rule applies only to R12 and does not authorize implementation, commits or pushes.
