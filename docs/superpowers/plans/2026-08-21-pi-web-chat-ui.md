# Pi-web Chat UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle pi-native’s shell chrome and Chat tab to match pi-web’s paper session UI (icon rail, drawers, labeled USER/ASSISTANT panels, `pi_web` default palette) without changing the JSONL / `pi` bridge.

**Architecture:** Keep the Native SDK markup + TypeScript core loop. Add `sidebarPanel` state and a `pi_web` palette in `src/core.ts`; rewrite `src/app.native` into a left icon rail + breadcrumb top bar + optional Chat drawer column + restyled Chat timeline/composer. Terminal/Diff/Agents/Settings **content** stays as-is; they only inherit the new chrome.

**Tech Stack:** Native SDK 0.9.x (`.native` markup, `@native-sdk/core`), existing `pi_bridge.py` unchanged.

**Spec:** `docs/superpowers/specs/2026-08-21-pi-web-chat-ui-design.md`

## Global Constraints

- No WebView Chat clone; markup-only UI.
- No wire-protocol / `pi_bridge.py` changes.
- Icon names must be Native built-ins only (spec table).
- Default `chatPalette` becomes `pi_web`; keep prior palettes selectable.
- Theme API is only `{ pack, colorScheme, accent }` — paper mood = light geist + accent `#6430d8` + markup structure (labeled panels), not custom CSS variables.
- Verify every task with: `npx --no-install native check` from repo root (after `npm ci` / patches if needed).
- Do not commit unrelated `.agents/` noise.

## File map

| File | Role |
| --- | --- |
| `src/core.ts` | `SidebarPanel`, `pi_web` palette, toggle/crumb/status helpers, Msg/update, defaults |
| `src/app.native` | Icon rail, top bar, Chat drawers, message/composer chrome |
| `docs/superpowers/specs/2026-08-21-pi-web-chat-ui-design.md` | Source of truth (read-only during impl) |

---

### Task 1: `pi_web` palette + default

**Files:**
- Modify: `src/core.ts` (`ChatPalette`, `paletteConfig`, `initialModel`, Msg union, `update` palette arms)
- Modify: `src/app.native` (Settings → Theme palette buttons only)

**Interfaces:**
- Consumes: existing `themeState` / `paletteConfig` pattern
- Produces: `ChatPalette` includes `"pi_web"`; `paletteConfig("pi_web")` → `{ colorScheme: "light", accent: "#6430d8" }`; Msg `palette_pi_web`; default `chatPalette: "pi_web"`

- [ ] **Step 1: Extend the palette type and config**

In `src/core.ts`, change:

```ts
export type ChatPalette =
  | "pi_web"
  | "pi_dark"
  | "pi_cyan"
  | "pi_accent"
  | "pi_violet"
  | "pi_light";
```

Update `paletteConfig`:

```ts
function paletteConfig(palette: ChatPalette): PaletteConfig {
  if (palette === "pi_web") return { colorScheme: "light", accent: "#6430d8" };
  if (palette === "pi_cyan") return { colorScheme: "dark", accent: "#00d7ff" };
  if (palette === "pi_accent") return { colorScheme: "dark", accent: "#5f87ff" };
  if (palette === "pi_violet") return { colorScheme: "dark", accent: "#9575cd" };
  if (palette === "pi_light") return { colorScheme: "light", accent: "#5a8080" };
  return { colorScheme: "dark", accent: "#8abeb7" }; // pi_dark
}
```

- [ ] **Step 2: Add Msg + update arm + default**

Add to `Msg`:

```ts
| { readonly kind: "palette_pi_web" }
```

In `update`, beside other palette cases:

```ts
case "palette_pi_web":
  return { ...model, chatPalette: "pi_web", statusText: asciiBytes("palette: pi web") };
```

In `initialModel()`:

```ts
chatPalette: "pi_web",
```

- [ ] **Step 3: Expose in Settings Theme UI**

In `src/app.native` Theme section, put Pi Web first:

```xml
<text>Pi palette (accent + scheme)</text>
<row gap="8">
  <button size="sm" selected="{chatPalette == 'pi_web'}" on-press="palette_pi_web">Pi Web</button>
  <button size="sm" selected="{chatPalette == 'pi_dark'}" on-press="palette_pi_dark">Pi Dark</button>
  <button size="sm" selected="{chatPalette == 'pi_cyan'}" on-press="palette_pi_cyan">Pi Cyan</button>
</row>
<row gap="8">
  <button size="sm" selected="{chatPalette == 'pi_accent'}" on-press="palette_pi_accent">Pi Accent</button>
  <button size="sm" selected="{chatPalette == 'pi_violet'}" on-press="palette_pi_violet">Pi Violet</button>
  <button size="sm" selected="{chatPalette == 'pi_light'}" on-press="palette_pi_light">Pi Light</button>
</row>
```

- [ ] **Step 4: Verify**

Run:

```bash
cd /share/data/sources/pi-native && npx --no-install native check
```

Expected: exit 0 (no unknown Msg / binding errors).

- [ ] **Step 5: Commit**

```bash
git add src/core.ts src/app.native
git commit -m "$(cat <<'EOF'
Add pi_web palette as the default chat theme.

EOF
)"
```

---

### Task 2: Sidebar panel state + chrome helpers

**Files:**
- Modify: `src/core.ts` (types, Model field, Msgs, helpers, `update` for tabs + toggles)

**Interfaces:**
- Consumes: `MainTab`, existing tab Msg arms
- Produces:
  - `export type SidebarPanel = "none" | "workspaces" | "sessions" | "worktrees"`
  - `model.sidebarPanel: SidebarPanel` (default `"none"`)
  - `toggleSidebarPanel(current, target): SidebarPanel`
  - `chromeCrumb(model): Uint8Array`
  - `runStatusLabel(model): Uint8Array` → `@ running` / `@ idle`
  - `sessionProgressLabel(model): Uint8Array`
  - `hasTimelineItems(model): boolean`
  - `isSidebarWorkspaces|Sessions|Worktrees(model): boolean`
  - `hasWorkspaces|hasSessions|hasWorktrees(model): boolean`
  - Msgs: `sidebar_workspaces`, `sidebar_sessions`, `sidebar_worktrees`, `sidebar_close`
  - Non-chat tab arms clear `sidebarPanel` to `"none"`

- [ ] **Step 1: Add pure helpers (near other exports)**

```ts
export type SidebarPanel = "none" | "workspaces" | "sessions" | "worktrees";

export function toggleSidebarPanel(
  current: SidebarPanel,
  target: Exclude<SidebarPanel, "none">,
): SidebarPanel {
  if (current === target) return "none";
  return target;
}

function viewLabel(tab: MainTab): Uint8Array {
  if (tab === "chat") return asciiBytes("Chat");
  if (tab === "terminal") return asciiBytes("Terminal");
  if (tab === "diff") return asciiBytes("Diff");
  if (tab === "agents") return asciiBytes("Agents");
  return asciiBytes("Settings");
}

function shortBytes(src: Uint8Array, maxChars: number): Uint8Array {
  if (src.length === 0) return asciiBytes("—");
  // Truncate on UTF-8 bytes conservatively for crumb width.
  if (src.length <= maxChars) return src;
  const out = new Uint8Array(maxChars);
  for (let i = 0; i < maxChars; i++) out[i] = src[i];
  return out;
}

export function chromeCrumb(model: Model): Uint8Array {
  const parts: Uint8Array[] = [
    asciiBytes("Pi Native"),
    viewLabel(model.mainTab),
    shortBytes(workspaceTitle(model), 24),
  ];
  if (model.mainTab === "chat") {
    parts.push(shortBytes(sessionTitle(model), 28));
  }
  let total = 0;
  for (let i = 0; i < parts.length; i++) {
    total = total + parts[i].length;
    if (i > 0) total = total + 3; // " · "
  }
  const out = new Uint8Array(total);
  let pos = 0;
  for (let i = 0; i < parts.length; i++) {
    if (i > 0) {
      out[pos] = 0x20;
      out[pos + 1] = 0xc2;
      out[pos + 2] = 0xb7; // middle dot in UTF-8 is U+00B7 → c2 b7; simpler: use ASCII " · "
      // Prefer ASCII sep to avoid encoding mistakes:
    }
  }
  // Implement with asciiBytes(" · ") join instead of the sketch above.
  return joinAsciiSep(parts, asciiBytes(" · "));
}

function joinAsciiSep(parts: readonly Uint8Array[], sep: Uint8Array): Uint8Array {
  if (parts.length === 0) return EMPTY;
  let total = sep.length * (parts.length - 1);
  for (let i = 0; i < parts.length; i++) total = total + parts[i].length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (let i = 0; i < parts.length; i++) {
    if (i > 0) {
      for (let j = 0; j < sep.length; j++) {
        out[pos] = sep[j];
        pos = pos + 1;
      }
    }
    for (let j = 0; j < parts[i].length; j++) {
      out[pos] = parts[i][j];
      pos = pos + 1;
    }
  }
  return out;
}

export function runStatusLabel(model: Model): Uint8Array {
  if (model.status === "running" || model.status === "loading") {
    return asciiBytes("@ running");
  }
  return asciiBytes("@ idle");
}

export function sessionProgressLabel(model: Model): Uint8Array {
  const n = model.items.length;
  if (n === 0) return EMPTY;
  // "Beginning of session · Showing messages 1-N of N"
  const nBytes = asciiBytes(String(n));
  return joinAsciiSep(
    [
      asciiBytes("Beginning of session"),
      joinAsciiSep(
        [asciiBytes("Showing messages 1-"), nBytes, asciiBytes(" of "), nBytes],
        EMPTY,
      ),
    ],
    asciiBytes(" · "),
  );
}

export function hasTimelineItems(model: Model): boolean {
  return model.items.length > 0;
}

export function isSidebarWorkspaces(model: Model): boolean {
  return model.sidebarPanel === "workspaces";
}
export function isSidebarSessions(model: Model): boolean {
  return model.sidebarPanel === "sessions";
}
export function isSidebarWorktrees(model: Model): boolean {
  return model.sidebarPanel === "worktrees";
}
export function hasWorkspaces(model: Model): boolean {
  return model.workspaces.length > 0;
}
export function hasSessions(model: Model): boolean {
  return model.sessions.length > 0;
}
export function hasWorktrees(model: Model): boolean {
  return model.worktrees.length > 0;
}
```

**Important:** Implement `chromeCrumb` using only `joinAsciiSep` + `asciiBytes(" · ")` (no broken UTF-8 sketch). Delete the incomplete middle-dot comment block when coding.

- [ ] **Step 2: Wire Model + Msg + update**

Add `readonly sidebarPanel: SidebarPanel` to `Model`; default `"none"` in `initialModel`.

Add Msg arms:

```ts
| { readonly kind: "sidebar_workspaces" }
| { readonly kind: "sidebar_sessions" }
| { readonly kind: "sidebar_worktrees" }
| { readonly kind: "sidebar_close" }
```

Update arms:

```ts
case "sidebar_workspaces":
  return {
    ...model,
    sidebarPanel: toggleSidebarPanel(model.sidebarPanel, "workspaces"),
  };
case "sidebar_sessions":
  return {
    ...model,
    sidebarPanel: toggleSidebarPanel(model.sidebarPanel, "sessions"),
  };
case "sidebar_worktrees":
  return {
    ...model,
    sidebarPanel: toggleSidebarPanel(model.sidebarPanel, "worktrees"),
  };
case "sidebar_close":
  return { ...model, sidebarPanel: "none" };
```

Change every non-chat tab arm so it sets `sidebarPanel: "none"` (at least `tab_terminal`, `tab_diff`, `tab_agents`, `tab_settings`). Keep `tab_chat` without clearing (or explicitly keep current panel).

- [ ] **Step 3: Verify helpers compile**

```bash
cd /share/data/sources/pi-native && npx --no-install native check
```

Expected: exit 0. If markup does not yet bind new helpers, that is fine — unused exports are OK; unknown Msg kinds in markup would fail (do not reference them in markup until Task 3).

- [ ] **Step 4: Commit**

```bash
git add src/core.ts
git commit -m "$(cat <<'EOF'
Add sidebar drawer state and chrome label helpers.

EOF
)"
```

---

### Task 3: Shell chrome — icon rail + breadcrumb top bar

**Files:**
- Modify: `src/app.native` (replace text `<tabs>` header with rail + top bar; wrap existing view bodies)

**Interfaces:**
- Consumes: `isChatTab`…`isSettingsTab`, `chromeCrumb`, `canRelaunch`, tab Msgs, sidebar Msgs + flags from Task 2
- Produces: Visual shell matching spec diagram; Chat secondary icons visible only when `isChatTab`

- [ ] **Step 1: Replace the outer chrome**

Replace the current top `<row height="44" …><tabs>…` block with this structure (keep the trailing `<if test="{isChatTab}">` bodies for now, but remove the old always-visible left Workspaces column in Task 4 — for this task, **temporarily keep** the existing Chat left column so the app still usable, OR move it under drawer flags if you prefer one bigger edit; prefer completing rail+top bar first while leaving the old Chat sidebar in place, then Task 4 migrates it).

New outer shape:

```xml
<stack>
<column background="background">
  <row grow="1">
    <!-- Primary rail -->
    <column width="48" gap="6" padding="8" background="surface" cross="center">
      <button size="sm" variant="ghost" icon="file-text" label="Chat" selected="{isChatTab}" on-press="tab_chat" />
      <button size="sm" variant="ghost" icon="terminal" label="Terminal" selected="{isTerminalTab}" on-press="tab_terminal" />
      <button size="sm" variant="ghost" icon="git-pull-request" label="Diff" selected="{isDiffTab}" on-press="tab_diff" />
      <button size="sm" variant="ghost" icon="circle-dot" label="Agents" selected="{isAgentsTab}" on-press="tab_agents" />
      <button size="sm" variant="ghost" icon="settings" label="Settings" selected="{isSettingsTab}" on-press="tab_settings" />
      <if test="{isChatTab}">
        <separator />
        <button size="sm" variant="ghost" icon="folder" label="Workspaces" selected="{isSidebarWorkspaces}" on-press="sidebar_workspaces" />
        <button size="sm" variant="ghost" icon="archive" label="Sessions" selected="{isSidebarSessions}" on-press="sidebar_sessions" />
        <button size="sm" variant="ghost" icon="git-branch" label="Worktrees" selected="{isSidebarWorktrees}" on-press="sidebar_worktrees" />
      </if>
    </column>
    <separator />
    <column grow="1">
      <row height="44" padding="10" gap="8" cross="center" background="surface" window-drag="true">
        <text grow="1">{chromeCrumb}</text>
        <if test="{canRelaunch}">
          <button size="sm" variant="secondary" on-press="relaunch_app">Relaunch</button>
        </if>
        <button size="sm" variant="ghost" icon="refresh-cw" label="Check for updates" on-press="check_update" />
        <button size="sm" variant="ghost" on-press="refresh">Refresh</button>
      </row>
      <separator />
      <!-- existing isChatTab / isTerminalTab / … bodies stay here -->
```

Close the extra `column`/`row` wrappers at the end before `<status-bar>`.

- [ ] **Step 2: Verify**

```bash
cd /share/data/sources/pi-native && npx --no-install native check
```

Expected: exit 0. Fix any invalid icon names against the built-in list if check fails.

- [ ] **Step 3: Commit**

```bash
git add src/app.native
git commit -m "$(cat <<'EOF'
Replace text tabs with icon rail and breadcrumb chrome.

EOF
)"
```

---

### Task 4: Chat drawers + labeled message chrome + composer

**Files:**
- Modify: `src/app.native` (Chat tab body only)

**Interfaces:**
- Consumes: `isSidebar*`, `hasWorkspaces|Sessions|Worktrees`, `hasTimelineItems`, `sessionProgressLabel`, `runStatusLabel`, existing list/composer bindings
- Produces: Spec Chat visual — drawers default closed; USER/ASSISTANT full-width labeled panels; composer with send icon + status pill

- [ ] **Step 1: Restructure Chat body**

Replace the Chat `<row grow="1">` that always shows the 260px sidebar with:

```xml
<if test="{isChatTab}">
  <row grow="1">
    <if test="{isSidebarWorkspaces}">
      <column width="260" gap="8" padding="10" background="surface">
        <row cross="center" gap="8">
          <text size="heading" grow="1">Workspaces</text>
          <button size="sm" variant="ghost" icon="x" label="Close" on-press="sidebar_close" />
        </row>
        <if test="{hasWorkspaces}">
          <scroll grow="1">
            <column gap="4">
              <for each="workspaces" as="w">
                <button size="sm" selected="{w.id == selectedWorkspaceId}" on-press="select_workspace:{w.id}">
                  {w.display} ({w.countLabel})
                </button>
              </for>
            </column>
          </scroll>
        </if>
        <else>
          <text wrap="true">No workspaces yet. Refresh after pi has sessions under ~/.pi/agent/sessions.</text>
        </else>
      </column>
      <separator />
    </if>

    <if test="{isSidebarSessions}">
      <column width="260" gap="8" padding="10" background="surface">
        <row cross="center" gap="8">
          <text size="heading" grow="1">Sessions</text>
          <button size="sm" variant="ghost" icon="x" label="Close" on-press="sidebar_close" />
        </row>
        <if test="{hasSessions}">
          <scroll grow="1">
            <column gap="4">
              <for each="sessions" as="s">
                <button size="sm" selected="{s.id == selectedSessionId}" on-press="select_session:{s.id}">
                  {s.preview}
                </button>
              </for>
            </column>
          </scroll>
        </if>
        <else>
          <text wrap="true">No sessions in this workspace.</text>
        </else>
      </column>
      <separator />
    </if>

    <if test="{isSidebarWorktrees}">
      <column width="260" gap="8" padding="10" background="surface">
        <row cross="center" gap="8">
          <text size="heading" grow="1">Worktrees</text>
          <button size="sm" variant="ghost" icon="x" label="Close" on-press="sidebar_close" />
        </row>
        <if test="{hasWorktrees}">
          <scroll grow="1">
            <column gap="4">
              <for each="worktrees" as="t">
                <button size="sm" selected="{t.id == selectedWorktreeId}" on-press="select_worktree:{t.id}">
                  {t.branch} · {t.head}
                </button>
              </for>
            </column>
          </scroll>
        </if>
        <else>
          <text wrap="true">No worktrees listed for this cwd.</text>
        </else>
        <text-field label="Worktree path" text="{wtPathDraft}" placeholder="/path/to/worktree" on-input="wt_path_edit" />
        <text-field label="Branch" text="{wtBranchDraft}" placeholder="feature/name" on-input="wt_branch_edit" />
        <button size="sm" variant="secondary" on-press="add_worktree">Add worktree</button>
      </column>
      <separator />
    </if>

    <column grow="1" gap="8" padding="12" max-width="880">
      <!-- session header, modes, models: keep existing controls, size="sm" -->
      <!-- progress line -->
      <if test="{hasTimelineItems}">
        <text text-alignment="center" foreground="text_muted">{sessionProgressLabel}</text>
      </if>

      <scroll grow="1">
        <column gap="12">
          <for each="items" as="item">
            <if test="{item.isUser}">
              <panel padding="10" background="surface">
                <column gap="4">
                  <badge variant="secondary">USER</badge>
                  <text wrap="true">{item.body}</text>
                </column>
              </panel>
            </if>
            <if test="{item.isAssistant}">
              <panel padding="10" background="surface">
                <column gap="4">
                  <badge variant="secondary">ASSISTANT</badge>
                  <markdown source="{item.body}" />
                </column>
              </panel>
            </if>
            <if test="{item.isTool}">
              <panel padding="8" background="surface">
                <column gap="4">
                  <text>{item.label}</text>
                  <code source="{item.body}" language="plain" />
                </column>
              </panel>
            </if>
            <if test="{item.isMeta}">
              <row gap="8" cross="center">
                <badge variant="secondary">{item.label}</badge>
                <text wrap="true">{item.body}</text>
              </row>
            </if>
          </for>
          <if test="{!hasTimelineItems}">
            <text wrap="true" foreground="text_muted">Select a session and message pi to begin.</text>
          </if>
        </column>
      </scroll>

      <row height="8" background="surface" on-drag="composer_dragged:{nextItemId}" />
      <input-group label="Message">
        <textarea
          text="{draft}"
          placeholder="Message pi… (Enter to send, Shift+Enter newline)"
          on-input="draft_edit"
          on-submit="send"
          submit-on-enter="true"
          height="{composerHeight}"
        />
        <input-group-actions gap="8" cross="center">
          <badge variant="secondary">{runStatusLabel}</badge>
          <spacer grow="1" />
          <if test="{canCancel}">
            <button size="sm" variant="ghost" on-press="cancel_run">Stop</button>
          </if>
          <else>
            <button variant="primary" icon="send" label="Send" on-press="send">Send</button>
          </else>
        </input-group-actions>
      </input-group>
    </column>
  </row>
</if>
```

Keep the existing session title row, Plan/Ask/Everything, and model chips **above** the progress line (same bindings as today).

If `max-width` is rejected by markup check, drop it and rely on padding; if `foreground="text_muted"` fails, omit foreground.

- [ ] **Step 2: Verify**

```bash
cd /share/data/sources/pi-native && npx --no-install native check
```

Expected: exit 0. Fix attribute/icon issues until clean.

- [ ] **Step 3: Commit**

```bash
git add src/app.native
git commit -m "$(cat <<'EOF'
Restyle Chat with drawers and labeled message panels.

EOF
)"
```

---

### Task 5: Acceptance pass + README note

**Files:**
- Modify: `README.md` (one short Features bullet about pi-web-inspired chrome / Pi Web palette)
- Optionally run app on GTK4 host if available

**Interfaces:**
- Consumes: completed Tasks 1–4
- Produces: Spec acceptance checklist satisfied; brief user-facing mention

- [ ] **Step 1: Re-run check**

```bash
cd /share/data/sources/pi-native && npx --no-install native check
```

Expected: exit 0.

- [ ] **Step 2: Manual acceptance (when DISPLAY / nixos-dev available)**

Walk the spec checklist:

1. Cold start → Chat + paper/light accent, icon rail, no text tab strip.
2. Rail switches five views; non-Chat closes drawers.
3. Chat drawers mutually exclusive; default closed; Close / toggle works.
4. USER / ASSISTANT labeled panels.
5. New / Cancel / Send / Stop / modes / models still work.
6. Settings can select other Pi palettes and return to Pi Web.

If the graphical host is unavailable in the agent environment, record that in the commit message body and leave a short note in the PR/summary; still ship the check-clean code.

- [ ] **Step 3: README blurb**

Under Features / v0.2+, add one line:

```markdown
- **Chrome** — pi-web-inspired icon rail, session drawers, and default **Pi Web** paper palette (Settings → Theme).
```

- [ ] **Step 4: Commit**

```bash
git add README.md
git commit -m "$(cat <<'EOF'
Note pi-web-inspired chrome in the README.

EOF
)"
```

---

## Spec coverage self-review

| Spec requirement | Task |
| --- | --- |
| `pi_web` tokens / default palette | Task 1 |
| Keep old palettes | Task 1 |
| Icon rail for five views | Task 3 |
| Breadcrumb top bar | Task 2 helpers + Task 3 |
| Chat secondary drawer icons | Task 3 |
| Mutually exclusive drawers default closed | Task 2 + Task 4 |
| Clear drawers on non-Chat | Task 2 |
| USER/ASSISTANT labeled full-width panels | Task 4 |
| Composer send/status | Task 4 |
| Empty drawer / empty timeline copy | Task 4 |
| Non-goals (no bridge/WebView/deep other tabs) | respected by file map |
| Acceptance checklist | Task 5 |

## Placeholder / consistency notes

- `chromeCrumb` must use `joinAsciiSep` + ASCII `" · "` (implemented fully in Task 2 — do not leave the UTF-8 sketch).
- Icon set locked: `file-text`, `terminal`, `git-pull-request`, `circle-dot`, `settings`, `folder`, `archive`, `git-branch`, `send`, `refresh-cw`, `x`.
- Native `ThemeState` cannot set `#f7f1e6` directly; light + `#6430d8` accent is the palette contract.
