# Changelog

All notable changes to Cowoo are documented in this file.

## [v0.8.2] - 2026-12-03

Changes since `v0.8.1`:

### Features

- **desktop:** open manager chat after project creation (9280609)
- provision project managers and support agent creation (a9acf59)

## [v0.8.1] - 2026-12-02

Changes since `v0.8.0`:

### Features

- **desktop:** append @agent mention to composer when clicking empty thread chips (55aec1b)
- **desktop:** replace empty thread engine probe with welcome placeholder (19c46c8)

### Bug Fixes

- **ci:** create GitHub Release with changelog notes before electron-builder upload (c91ca8a)
- **ci:** patch release body via gh api to avoid 422 tag_name conflict (fba2630)
- **desktop:** disable DevTools and reload menu items in packaged builds (5913a29)

## [v0.8.0] - 2026-12-02

Changes since `v0.7.0`:

### Features

- **desktop:** show build metadata in Settings About and route About menu item (f46493a)
- **desktop:** add hover message action bar with copy, branch, and smart timestamp (7039904)
- **daemon:** add thread branching preserving all agent sessions (d09751e)
- **shared:** add thread branch input schema (91512c7)
- **desktop:** add composer queue dock and multi-mention dispatch (804baf5)
- **daemon:** support concurrent turns, queueing, steering, and prompt refinements (5da388d)
- **shared:** add multi-target message schema and thread queue events (b905368)
- add cowoo_browser MCP server and browser tab mentions (4cc5a96)

### Bug Fixes

- **desktop:** avoid auto-linking model and version slugs as file paths (d198666)

### Performance

- **daemon:** stabilize system prompt and MCP tools for KV cache and refine multi-agent notes (6c06523)

### Styling

- **desktop:** use the macOS icon on loading screens (2faeab1)
- **desktop:** refine message bubble padding and attachment thumbnail radius (ef0a758)
