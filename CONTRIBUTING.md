# Contributing to Cowoo

You can help by reporting a bug, suggesting an improvement, updating the documentation, or sending a pull request.

## Report bugs and suggest improvements

Search existing issues for the same problem before opening a new one. For a bug, include the Cowoo version, your macOS version, the steps to reproduce it, and what you expected to happen. Name the coding tool you used if the issue involves an agent. For an improvement, describe what you were trying to do and where the current workflow fell short. [GitHub Issues](https://github.com/jas0ncn/cowoo/issues)

Use sample data in screenshots and examples where possible. Remove credentials, private chats, code, and local paths from anything you share publicly.

## Run Cowoo locally

Use macOS for desktop development. Install Node.js 24 or later and the pnpm version specified in `package.json`. Fork and clone the repository, then run these commands from its root.

```bash
pnpm install
pnpm dev:desktop
```

The command builds the shared packages and starts Cowoo Dev with a local daemon. To test an agent workflow, install and sign in to a supported coding tool such as Claude Code or Codex. Check that Cowoo detects it under **Settings → Agent Engines**.

Cowoo Dev discovers its daemon through `daemon-dev.json` in `COWOO_HOME` (`~/.cowoo` by default). Set `COWOO_DAEMON_PORT` in the repository's `.env` to use a fixed port when starting the development daemon. An environment variable set in the shell takes precedence. Both daemons use the same database and automation schedules when they share `COWOO_HOME`.

To try changes with a fresh set of projects and conversations, start Cowoo Dev with a temporary data directory.

```bash
COWOO_HOME="$(mktemp -d)" pnpm dev:desktop
```

## Find the right place to work

- Desktop app and UI in [`apps/desktop`](apps/desktop).
- Agent execution and workspace behavior in [`packages/daemon`](packages/daemon).
- Data types used by both the desktop app and daemon in [`packages/shared`](packages/shared).
- The public website in [`apps/website`](apps/website).

## Make and verify a change

- Keep the pull request focused on one problem. Add or update a test when the change fixes a bug or changes behavior that the existing tests do not cover.
- Use existing UI components and localization keys where they fit. Update the locale catalogs together when UI copy changes. [Style guide](docs/STYLEGUIDE.md)
- Update the relevant documentation when you change how users work with Cowoo or how packages interact. [Product design](docs/PRODUCT_DESIGN.md) · [Technical architecture](docs/TECHNICAL_ARCHITECTURE.md) · [Repository conventions](AGENTS.md)

For code changes, run the formatter before committing, review its diff, and run the checks below.

```bash
pnpm format
pnpm typecheck
pnpm test
pnpm lint
```

Use `pnpm test path/to/file.test.ts` to run a single test file. Use `pnpm build` when you need to verify the production build.

## Open a pull request

Push your branch to your fork and open a pull request against Cowoo’s `main` branch. Explain what changed, why it matters, and how you verified it. Link the relevant issue and include a screenshot or short recording when it helps reviewers understand a visible change. Mention any checks you could not run.

Write commit messages and repository documentation in English. Use Conventional Commits for subjects, for example `fix(desktop): preserve drafts when switching threads`.

Cowoo's [Apache License 2.0](LICENSE) applies to contributions submitted for inclusion under Section 5 of the license.
