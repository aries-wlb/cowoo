<p align="center">
  <img src="./apps/desktop/resources/icons/linux/256x256.png" width="112" height="112" alt="Cowoo app icon">
</p>

<h1 align="center">Cowoo</h1>
<p align="center"><b>Cowoo</b> brings your existing local agents (Claude Code, ChatGPT, Antigravity, and any ACP-compatible custom agent) into one multi-agents collaborative development environment.</p>

<p align="center">
  <a href="https://github.com/jas0ncn/cowoo/releases/latest"><b>Download for macOS</b></a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#features">Features</a> ·
  <a href="#supported-engines">Supported Engines</a>
</p>

---

## Why Cowoo?

Most coding agents work alone in isolated terminal windows. When a task spans frontend, backend, and testing—or when you want Claude Code to plan, Codex to implement, and another agent to review—you end up copy-pasting context between tabs.

**Cowoo** gives your local coding agents a shared workspace and a clean group-chat interface. You stay in control, use the CLI subscriptions you already have, and let specialized teammates collaborate right beside your code.

---

## Features

* **One Team, Multiple Engines** — Create specialized agents for each project (such as Frontend, Backend, QA, or Reviewer) and assign each teammate the local engine and model that fits them best.
* **Multi-Repo Projects & Safe Git Worktrees** — Group one or more local folders and Git repositories into a single Project. Work directly in Local mode, or spin up isolated Git Worktrees per thread so experiments never touch your main branch.
* **Focused Group Threads & Direct Chats** — Mention `@Agent` to wake only the teammate you want—no noisy broadcasts or wasted tokens. Need a quick 1-on-1? Open a direct chat with any agent anytime.
* **Async Agent Handoffs with Guardrails** — Teammates can hand off completed work, summaries, and file references to the next agent in the same thread. Built-in loop protection pauses and asks for your confirmation before runaway chains happen.
* **Organic Role Learning (`/learn`)** — Instead of maintaining brittle prompt templates, ask an agent to `/learn` your codebase. It explores your project and builds its own persistent workspace memory over time.
* **Rich `@` Mentions & Skills Management** — Reference teammates, project files (respecting `.gitignore`), folders, and Skills right from the composer. Browse, preview, and toggle global or project Skills from Settings.
* **Side-by-Side Files & Git Diffs** — Click any file mentioned in a reply to inspect or edit it in the right-hand pane alongside the conversation, pin tabs with a double-click, and review live Git diffs without leaving the app.
* **Instant Control** — Watch thinking steps and tool calls stream in real time, then collapse cleanly once finished. Stop any active response anytime with the stop button or by pressing `Esc` twice.
* **Local-First & Private** — Cowoo runs completely on your machine and reuses your existing local CLI authentication. No API keys are stored or proxied by Cowoo.

---

## Quick Start

1. **Download Cowoo**
   Grab the latest macOS `.dmg` from [GitHub Releases](https://github.com/jas0ncn/cowoo/releases/latest). Cowoo supports built-in automatic updates so you always stay up to date.
2. **Use Your Existing Local Agents**
   Make sure at least one supported CLI is installed and signed in on your machine (for example `claude`, `codex`, or `agy`). Cowoo automatically detects available engines in **Settings → Workspace → Agent Engines**.
3. **Create a Project & Build Your Team**
   Add one or more local repositories, create your agents, and optionally run `/learn` so each teammate understands its part of the codebase.
4. **Start Collaborating**
   Open a thread, `@` mention an agent (and any relevant files or Skills), watch teammates hand off work, and review files or Git diffs side by side.

---

## Supported Engines

Cowoo works with the local coding CLIs you already use:

* **Claude Code** (`claude`)
* **OpenAI Codex** (`codex`)
* **Antigravity** (`agy`)
* **Cursor CLI** (`agent`)
* **OpenCode** (`opencode`)
* **Pi** (`pi-acp`)
* **CodeBuddy Code** (`codebuddy`)
* **Any ACP-compatible custom agent**

---

## Languages & Appearance

* The interface is available in English, Simplified Chinese, Traditional Chinese, Japanese, Korean, Russian, Spanish, Indonesian, and Thai. It follows your system language by default. You can also choose a language in Settings → Appearance → Language.
* Light, Dark, and System themes with customizable accent colors and typography.

---

<details>
<summary><b>Contributing & Building from Source</b></summary>

Requires **Node.js `>= 24`** and **pnpm `>= 10`**.

```bash
pnpm install
pnpm build
pnpm dev:desktop
```

For architecture and contributor documentation, see [`docs/PRODUCT_DESIGN.md`](./docs/PRODUCT_DESIGN.md), [`docs/TECHNICAL_ARCHITECTURE.md`](./docs/TECHNICAL_ARCHITECTURE.md), [`docs/STYLEGUIDE.md`](./docs/STYLEGUIDE.md), and [`AGENTS.md`](./AGENTS.md).

</details>
