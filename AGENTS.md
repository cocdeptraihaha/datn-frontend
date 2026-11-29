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
