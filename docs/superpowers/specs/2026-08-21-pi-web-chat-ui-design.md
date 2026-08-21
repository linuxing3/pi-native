# Pi Native Chat UI — pi-web high-fidelity redesign

**Date:** 2026-08-21  
**Status:** Approved for planning  
**Reference:** [pi-web.dev](https://pi-web.dev/) product chrome + paper theme  
**Approach:** Markup shell rewrite within Native SDK (no WebView Chat)

## Goal

Make the pi-native desktop shell feel like pi-web’s session UI: warm paper palette, icon navigation, labeled USER/ASSISTANT message chrome, and collapsible workspace drawers — without changing the JSONL / `pi` CLI bridge.

## Decisions (locked)

| Topic | Choice |
| --- | --- |
| Scope | Chat-first visual + shell chrome; other tabs keep current content |
| Fidelity | High — paper colors, labeled panels, icon tool chrome |
| Sidebar | Icon rail + mutually exclusive collapsible drawers |
| Main nav | All five views (Chat, Terminal, Diff, Agents, Settings) live on one icon rail |
| Implementation | Restructure `app.native` + small `core.ts` state; add `pi_web` palette |

## Architecture

### Shell layout

```
┌────┬──────────────────────────────────┐
│Rail│  Top bar (breadcrumb + actions)  │
│    ├────────────┬─────────────────────┤
│Main│  [Drawer]  │  Main content       │
│view│  optional  │  (Chat timeline…)   │
└────┴────────────┴─────────────────────┘
```

- **Primary rail (~48px, always on):** icon buttons for Chat, Terminal, Diff, Agents, Settings. Selected state uses brand purple tint/outline. Rail background uses paper soft (`#eee5d5`).
- **Top bar:** breadcrumb `Pi Native · {view} · {workspace short} · {session short}`; right side Refresh, Check for updates, conditional Relaunch; `window-drag="true"`. Remove the current text `<tabs>` strip.
- **Chat secondary controls:** when Chat is active, open drawers via icons (`folder` → Workspaces, `archive` → Sessions, `git-branch` → Worktrees). One drawer at a time; toggle the same icon again to close (primary close path). Optional: a content-area dismiss control if Native hit-testing allows without breaking scroll.
- **Drawer (~260px):** reuse existing Workspaces / Sessions / Worktrees lists and Add worktree form; restyle only. Default closed.
- **Non-Chat views:** force `sidebarPanel = "none"`. Terminal / Diff / Agents / Settings **inner** layouts unchanged this pass; they inherit new rail, top bar, and paper surface.

### Icon mapping (Native built-ins only)

| Role | Built-in |
| --- | --- |
| Chat | `file-text` |
| Terminal | `terminal` |
| Diff | `git-pull-request` |
| Agents | `circle-dot` |
| Settings | `settings` |
| Workspaces drawer | `folder` |
| Sessions drawer | `archive` |
| Worktrees drawer | `git-branch` |
| Send | `send` |
| Refresh | `refresh-cw` |

No custom `app_icons` registration in this pass unless a critical control has no acceptable built-in.

## Chat visual system

### Canvas

- Background `#f7f1e6`.
- Message column readable width (~720–880px equivalent), not edge-to-edge wall of text.
- Optional centered muted line when messages exist: `Beginning of session · Showing messages …` derived from current item count.

### Message chrome

- **User:** full-width labeled panel (not right-aligned bubble). Header `USER`; body wrap. Soft lavender tint from brand purple.
- **Assistant:** full-width panel, header `ASSISTANT`, body via existing `<markdown>`. Panel `#fff9ee` / soft `#f0e6d6`.
- **Tool:** compact surface + label + `<code>`; meta/tool clusters may use a slim `EVENTS · N …` style separator from existing meta rows where practical — no new wire protocol.
- Prefer sharp / minimal radius to match pi-web (`--radius: 0` intent); use the smallest radius Native allows.

### Session header (above timeline)

- `sessionTitle` + muted `modelLabel` + New / Cancel.
- Plan / Ask / Everything and model chips: compact `sm` outline/ghost; selected = brand purple.

### Composer

- Bordered textarea (`line` `#c9bca8`); placeholder in the spirit of `Message pi…` (shorten if needed for Native).
- Footer: left status / idle-running pill; right Stop or Send (`icon="send"`).
- Keep Enter send, Shift+Enter newline, composer height drag.

### Empty / running

- Empty: one short hint; focus composer.
- Running: small `@ running` / `@ idle` badge near composer; do not interrupt the timeline.

## Theme

### New default palette: `pi_web`

| Token | Value |
| --- | --- |
| bg | `#f7f1e6` |
| soft | `#eee5d5` |
| panel | `#fff9ee` |
| panel strong | `#f0e6d6` |
| text | `#15131b` |
| muted | `#5f586a` |
| brand | `#6430d8` |
| teal | `#008c82` |
| ochre | `#b05f00` |
| line | `#c9bca8` |
| danger | `#b51d49` |

- Map into Native `background` / `surface` / accent via existing palette plumbing in `core.ts`.
- Keep `pi_dark`, `pi_cyan`, `pi_accent`, `pi_violet`, `pi_light` selectable in Settings → Theme.
- Default new sessions / first launch preference: `pi_web`.
- `themeScheme` light/dark/system remains; under `pi_web`, dark is a deepened paper variant (not pure black IDE chrome).

## State model (`core.ts`)

### Additions

- `sidebarPanel: "none" | "workspaces" | "sessions" | "worktrees"` — mutually exclusive.
- Msgs: open/toggle each panel; selecting a non-Chat tab clears panel.
- Derived bindings: rail selected flags, drawer visibility flags, `chromeCrumb` (or equivalent) string for the top bar.
- Default `chatPalette`: `pi_web`.

### Unchanged

- Session JSONL reading, `pi_bridge.py`, send/cancel/new session, worktree add, terminal/diff/agents logic, auth flows.

## Error / capacity boundaries

- Empty drawer lists: short empty copy, not a blank dead zone.
- Stay within Native widget budgets; long timelines continue to use existing scrolled `items` binding.
- Unknown/missing icons must not ship — only compile-checked built-in names.

## Non-goals (this pass)

- Deep IA redesign of Terminal, Diff, Agents, Settings content.
- True mobile breakpoints; pi-web marketing landing page.
- WebView-based Chat clone.
- New plugin system, OAuth UI, full VT terminal.
- Custom app icon pack (unless blocked by missing built-ins).

## Acceptance (manual)

1. Cold start opens paper-themed Chat with icon rail (no text tab strip).
2. Rail switches all five main views; non-Chat closes any drawer.
3. Chat: Workspaces / Sessions / Worktrees drawers are mutually exclusive and default closed.
4. Messages render as USER / ASSISTANT labeled full-width panels.
5. New / Cancel / Send / Stop / Plan·Ask·Everything / model select still work.
6. Settings can switch back to prior Pi palettes.

## Files likely touched

- `src/app.native` — shell chrome + Chat restyle
- `src/core.ts` — `sidebarPanel`, `pi_web` palette, crumb/drawer helpers, default palette
- Settings Theme UI — list `pi_web` as an option (and mark as default)

## Implementation note

After this spec is accepted, produce an implementation plan via the writing-plans skill; implement markup/theme first, then drawer state, then acceptance pass on a GTK4/Native build host.
