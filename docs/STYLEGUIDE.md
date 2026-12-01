# Cowoo UI Style Guide

This document defines Cowoo's visual language, semantic color roles, typography scale, window chrome, and interaction rules. Canonical CSS token values live in [`apps/desktop/src/renderer/src/styles/app.css`](../apps/desktop/src/renderer/src/styles/app.css); this guide documents *roles and rules*.

---

## 1. Visual Identity

Cowoo is **quiet, cool-neutral, and anchored by a single cobalt-indigo brand hue (`264.376°` in OKLCH)**:
* **Brand Accent**: `oklch(0.488 0.243 264.376)` — used strictly for primary affirmative actions, active focus/selection halos, `@mention` identity accents, and the Cowoo brand mark.
* **Cool-Tinted Neutrals**: All neutral surfaces (`background`, `sidebar`, `card`, `muted`, `border`, `foreground`) carry a whisper of chroma (`0.005–0.018`) along hue `264.376°`, unifying chrome and brand accent seamlessly across Light and Dark themes.
* **State Color Restraint**: Non-brand colors are reserved strictly for semantic states (ready/success, agent working, attention/guard/approval, destructive/error, git diff added/removed). Never use raw palette colors for decoration.

---

## 2. Color Tokens & Roles

Never hardcode hex or raw Tailwind palette classes (`bg-zinc-900`, `text-blue-500`) in component code. Always use semantic tokens exposed via `@theme inline` in `app.css`.

| Token | Role |
| :--- | :--- |
| `background` / `foreground` | Primary workspace canvas and body copy |
| `sidebar` / `sidebar-foreground` / `sidebar-accent` | Unified left sidebar and macOS top-left titlebar strip |
| `card` / `card-foreground` | Lifted surfaces (composer box, engine cards, handoff cards, settings modal) |
| `muted` / `muted-foreground` | Secondary badges, captions, timestamps, placeholders, inactive icons |
| `accent` / `accent-foreground` | Hover/active background for ghost icon buttons and list rows |
| `primary` / `primary-foreground` | Single affirmative CTA (`oklch(0.488 0.243 264.376)` with crisp white text in both Light and Dark modes) |
| `brand-soft` / `brand-text` | Translucent cobalt tint and high-contrast cobalt ink for `@Agent` chips, active links, and subtle brand highlights |
| `border` / `ring` | `1px` hairlines and `focus-visible` outlines |
| `status-ready` | Engine installed, daemon connected, turn succeeded, diff added |
| `status-working` | Active agent turn or background command running |
| `status-attention` | Permission request, sliding-window handoff guard pause, warnings |
| `destructive` | Irreversible delete/discard actions and fatal errors (never Cancel or Close) |

---

## 3. Typography Scale

System UI sans (`-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', sans-serif`) for chrome and prose; monospace (`SF Mono, ui-monospace, Menlo, Consolas, monospace`) strictly for code, file paths, branch names, and command output.

| Step | Size | Usage |
| :--- | :--- | :--- |
| Heading | `18px` (`text-lg`) | Empty-state and dialog titles (`font-semibold tracking-tight`) |
| Body / Chat | `13px` (`text-[13px]`) | Thread messages, sidebar rows, composer input, primary buttons |
| Secondary / Code | `12px` (`text-xs`) | Descriptions, timestamps, inline code blocks, tool output |
| Meta / Section | `11px` (`text-[11px]`) | Uppercase sidebar section headers (`font-semibold uppercase tracking-wider`), pills |
| Micro Badge | `10px` (`text-[10px]`) | Engine tags (`claude`, `codex`, `antigravity`), compact counters |

---

## 4. Window Chrome & Two-Column Layout

* **Titlebar Height**: `38px` (`--app-header-height`), `-webkit-app-region: drag`, with interactive controls explicitly marked `titlebar-no-drag`.
* **macOS Traffic Lights**: `titleBarStyle: 'hiddenInset'` with `trafficLightPosition` centered vertically inside the `38px` header; reserve an `84px` `.traffic-light-pad` clear of all hit targets.
* **Top-Left Chrome (Orca-aligned)**: Immediately to the right of the traffic-light gutter, display the **Cowoo** title (no colored dot next to traffic lights) and the **Collapse/Expand Sidebar** icon button (`⌘B`). When the sidebar is collapsed, those same controls appear seamlessly in the main workspace header so toggling back is always one click away.
* **Resizable Left Sidebar**: Default `256px` (clamped `210px–360px`), unified `--sidebar` surface from top to bottom, separated from the main canvas by a single `1px` `--border` hairline with an invisible `8px` resize grab strip.
* **Native System Menu**: Always register the platform application menu with `Settings...` (`⌘,` on macOS / `Ctrl+,` elsewhere), `Toggle Sidebar` (`⌘B`), standard `Edit` clipboard roles, and `Window` controls.

---

## 5. Radius, Elevation & Group-Chat Primitives

* **Radii**: Controls and rows use `rounded-md`; cards, composer, and dialogs use `rounded-xl`; status/mode pills use `rounded-full`.
* **Elevation (Max 3 Tiers)**:
  1. `1px border` hairline — default for chrome, panels, and dividers.
  2. `border + shadow-xs` — composer box, handoff cards, embedded status cards.
  3. `shadow-floating` — floating popovers (`@mention` picker, dropdown menus, Settings modal).
* **Execution Trace Fold**: Active agent turns stream steps live; completed turns auto-collapse into a single compact row with the fold chevron leading on the left.
* **Handoff & Guard Cards**: Outgoing handoffs render as bordered cards (`@From -> @To`) with expandable Markdown detail. Rate-limit guard pauses and permission requests use `--status-attention` border tint and explicit `Continue` / `Cancel` controls.
* **Quiet Back-Out Path**: `Cancel`, `Close`, and `Dismiss` always use neutral ghost/secondary styling—never red `destructive`.
* **Pointer Cursor Rule (Mandatory)**: Every interactive control (`button`, `[role="button"]`, `select`, `a[href]`, `summary`, clickable rows, toggles, and `label[for]`) MUST use `cursor: pointer` (enforced globally in `app.css`); disabled controls use `cursor: not-allowed`.
* **Full-Window Settings**: Settings open full-window inside the app (never as a cramped modal overlay), with a dedicated left navigation sidebar (`Back` button to the right of macOS traffic lights, `Esc` to exit) and a centered content column (`max-w-[720px]`) using grouped bordered cards.

---

## 6. Internationalization (i18n) Rules

* **English Source of Truth**: Every user-visible string in both Electron Main (menus, native dialogs) and Renderer passes through `i18next` with a stable dotted key and an inline English default (`t('sidebar.projects', 'Projects')`), mirrored in the canonical English catalog (`en.json`).
* **Lazy Non-English Catalogs**: Non-English locale JSON files are loaded lazily on demand and live strictly as data catalogs under the desktop `i18n/locales/` directory—never hardcoded inside TypeScript components.
* **Platform Shortcuts**: Always format modifier keys dynamically (`⌘` on macOS, `Ctrl+` on Windows/Linux).
