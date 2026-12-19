<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Commit rules

- Never add a `Co-Authored-By: Claude` trailer or any Claude/AI attribution to commit messages or PR descriptions.
- Do not change git `user.name` / `user.email`, and only commit or push when the user asks.

## DATN shared project memory

When this checkout is inside DATN, read the [vault handbook](../Obsidian/00-Bat-dau/Bo-nho-agent.md) and follow the workspace [AGENTS.md](../AGENTS.md); when cloning only this repo, read [docs/AGENT_CONTEXT.md](docs/AGENT_CONTEXT.md).

## R12 frontend simplification

For R12 work, read the [R12 plan and progress log](docs/FRONTEND_SIMPLIFICATION_R12.md) before editing. Include the current phase, allowed paths, reading task and acceptance checks in each worker brief. Follow G0–G8 in order. Require a documented product pilot review before G2. Stop on failed checks or unapproved scope changes, record evidence and resume from the last verified phase. File and line counts are never targets. This rule applies only to R12 and does not authorize implementation, commits or pushes.
