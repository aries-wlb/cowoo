# Cowoo

**A local multi-agents collaborative development environment for AI-native developers.**

Cowoo brings your existing local coding agents (Claude Code, OpenAI Codex, Antigravity, and any ACP-compatible custom agent) into one lightweight Electron desktop app. Instead of juggling noisy terminal tabs or bloated team chat channels, you cultivate specialized project roles via `/learn` (`@FE`, `@BE`, `@QA`, `@PR`, etc.) and collaborate with them inside clean, token-efficient group-chat threads.

---

## Core Capabilities (Phase 1 MVP)

* **Multi-Repo Project Workspace**: Attach 1..N local folders or Git repositories to a Project. Cowoo aggregates them into a unified symlinked workspace for `/learn` and `Local` mode, and supports switching to isolated `Worktree` mode on demand (via UI or the built-in `@Cowoo` agent).
* **Lightweight Role Cultivation (`/learn`)**: Name an agent, pick an engine, and provide a short learning prompt. The agent explores the workspace and persists its identity and structured Markdown memory via the built-in **Cowoo MCP Server**. Mix Project Agents with reusable Global Agents seamlessly.
* **Minimalist Group-Chat Threads**:
  * Strict single-target `@Agent` routing—never broadcast messages to all agents, preventing token explosion.
  * Real-time streaming of agent thinking and tool calls while active, automatically collapsed into a compact summary once completed.
  * Persistent per-`(Thread, Agent)` native sessions for seamless cross-turn `resume`.
* **Async Relay Handoffs & Rate-Limit Guard**: Agents hand off tasks asynchronously via Cowoo MCP (supporting inline Markdown payloads, workspace file refs, and external thread notes). A sliding-window consecutive handoff guard (`1m <= 4`, `10m <= 8`, `1h <= 16` per unordered agent pair, reset on human intervention) prevents runaway loops.
* **Pure TypeScript & Zero Native C++ Addons**: Distilled from Orca's architecture with a decoupled pure-Node daemon (`node:sqlite` + WAL) and thin Electron desktop shell—no `node-pty`, `better-sqlite3`, or `node-gyp` rebuild headaches.

---

## Documentation

* **Product Design**: [`docs/PRODUCT_DESIGN.md`](./docs/PRODUCT_DESIGN.md) — positioning, domain model, workspace modes, `/learn` lifecycle, group-chat interaction, handoff guardrails, and MVP scope.
* **Technical Architecture**: [`docs/TECHNICAL_ARCHITECTURE.md`](./docs/TECHNICAL_ARCHITECTURE.md) — system topology, Monorepo layout, 3-transport engine integration, Cowoo MCP, SQLite schema, and rate-limiting algorithm.
* **UI Style Guide**: [`docs/STYLEGUIDE.md`](./docs/STYLEGUIDE.md) — OKLCH cobalt-indigo palette (`oklch(0.488 0.243 264.376)`), typography scale, window chrome, and i18n rules.
* **Coding Agent Guidelines**: [`AGENTS.md`](./AGENTS.md) — hard architectural invariants, English-only policy, naming conventions, and engineering rules for AI coding agents.

---

## Prerequisites

* **Node.js**: `>= 24.x` (built-in `node:sqlite` required)
* **Package Manager**: `pnpm >= 10.x` (tested on `12.18.0`)
* **OS**: macOS primary for Phase 1 (cross-platform-friendly architecture)
* **Local Coding Agent CLIs** (install at least one for end-to-end runs):
  * Claude Code (`claude`)
  * OpenAI Codex (`codex`)
  * Antigravity (`agy`)

---

## Repository Structure

```text
cowoo/
├── docs/
│   ├── PRODUCT_DESIGN.md            # Product design specification
│   └── TECHNICAL_ARCHITECTURE.md    # Technical architecture specification
├── packages/
│   ├── shared/                      # Zod schemas, domain models, unified event protocol
│   └── daemon/                      # Pure Node daemon (engine adapters, MCP, SQLite, orchestrator)
├── apps/
│   └── desktop/                     # Thin Electron + React 19 + Tailwind v4 desktop app
├── .tmp/                            # Local read-only reference repos (gitignored, e.g. .tmp/orca)
├── README.md
└── AGENTS.md
```

---

## Development Commands

```bash
pnpm install        # Install workspace dependencies
pnpm build          # Build shared -> daemon -> desktop
pnpm typecheck      # Typecheck all workspace packages
pnpm test           # Run Vitest unit tests
pnpm lint           # Run oxlint across packages and apps
pnpm dev:daemon     # Start cowoo-daemon in watch mode
pnpm dev:desktop    # Start Electron desktop app in dev mode
```
