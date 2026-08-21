// Pi Native — desktop shell around the `pi` CLI (Native SDK subset).

import { Cmd, Sub, asciiBytes, utf8Bytes } from "@native-sdk/core";
import {
  type TextInputEvent,
  applyTextInputEvent,
  trimAsciiSpaces,
} from "@native-sdk/core/text";
import { type ThemeState } from "@native-sdk/core/events";

// Pty host unions must be named aliases in this entry (NS1063 / PtyEventArm).
export type PtyState = "output" | "exit";
export type PtyExitReason =
  | "exited"
  | "signaled"
  | "cancelled"
  | "rejected"
  | "spawn_failed";

export type Status = "idle" | "loading" | "running" | "failed";
export type ThemeScheme = "light" | "dark" | "system";
export type MainTab = "chat" | "terminal" | "diff" | "agents" | "settings";
export type SettingsTab = "theme" | "plugins" | "account";
export type ItemKind = "user" | "assistant" | "tool" | "meta" | "system";
export type ChatPalette =
  | "pi_web"
  | "pi_dark"
  | "pi_cyan"
  | "pi_accent"
  | "pi_violet"
  | "pi_light";
export type WorkMode = "plan" | "ask" | "everything";
export type SidebarPanel = "none" | "workspaces" | "sessions" | "worktrees";

export interface Workspace {
  readonly id: number;
  readonly dirname: Uint8Array;
  readonly display: Uint8Array;
  readonly cwd: Uint8Array;
  readonly countLabel: Uint8Array;
}

export interface SessionRow {
  readonly id: number;
  readonly sessionId: Uint8Array;
  readonly path: Uint8Array;
  readonly stamp: Uint8Array;
  readonly preview: Uint8Array;
}

export interface WorktreeRow {
  readonly id: number;
  readonly path: Uint8Array;
  readonly head: Uint8Array;
  readonly branch: Uint8Array;
}

export interface TimelineItem {
  readonly id: number;
  readonly kind: ItemKind;
  readonly label: Uint8Array;
  readonly body: Uint8Array;
  readonly isUser: boolean;
  readonly isAssistant: boolean;
  readonly isTool: boolean;
  readonly isMeta: boolean;
}

export interface DiffFile {
  readonly id: number;
  readonly path: Uint8Array;
  readonly source: Uint8Array;
  readonly addedSpec: Uint8Array;
  readonly removedSpec: Uint8Array;
}

export interface AgentRow {
  readonly id: number;
  readonly sid: Uint8Array;
  readonly path: Uint8Array;
  readonly display: Uint8Array;
  readonly preview: Uint8Array;
}

export interface PluginRow {
  readonly id: number;
  readonly name: Uint8Array;
  readonly kind: Uint8Array;
  readonly state: Uint8Array;
}

export interface AuthRow {
  readonly id: number;
  readonly provider: Uint8Array;
  readonly credType: Uint8Array;
  readonly expires: Uint8Array;
}

export interface ModelRow {
  readonly id: number;
  readonly fullId: Uint8Array;
  readonly provider: Uint8Array;
  readonly selected: boolean;
}

export interface Model {
  readonly home: Uint8Array;
  readonly root: Uint8Array;
  readonly bridge: Uint8Array;
  readonly python: Uint8Array;
  readonly status: Status;
  readonly statusText: Uint8Array;
  readonly mainTab: MainTab;
  readonly sidebarPanel: SidebarPanel;
  readonly workspaces: readonly Workspace[];
  readonly sessions: readonly SessionRow[];
  readonly worktrees: readonly WorktreeRow[];
  readonly items: readonly TimelineItem[];
  readonly diffFiles: readonly DiffFile[];
  readonly agents: readonly AgentRow[];
  readonly plugins: readonly PluginRow[];
  readonly authRows: readonly AuthRow[];
  readonly selectedWorkspaceId: number;
  readonly selectedSessionId: number;
  readonly selectedWorktreeId: number;
  readonly selectedDiffFileId: number;
  readonly selectedAgentId: number;
  readonly selectedPluginId: number;
  readonly selectedAuthId: number;
  readonly selectedDirname: Uint8Array;
  readonly selectedCwd: Uint8Array;
  readonly selectedSessionPath: Uint8Array;
  readonly draft: Uint8Array;
  readonly draftAnchor: number;
  readonly draftFocus: number;
  readonly agentDraft: Uint8Array;
  readonly agentDraftAnchor: number;
  readonly agentDraftFocus: number;
  readonly termDraft: Uint8Array;
  readonly termDraftAnchor: number;
  readonly termDraftFocus: number;
  readonly termOut: Uint8Array;
  readonly shellRunning: boolean;
  readonly agent1Running: boolean;
  readonly agent2Running: boolean;
  readonly agent1Log: Uint8Array;
  readonly agent2Log: Uint8Array;
  readonly wtPathDraft: Uint8Array;
  readonly wtPathAnchor: number;
  readonly wtPathFocus: number;
  readonly wtBranchDraft: Uint8Array;
  readonly wtBranchAnchor: number;
  readonly wtBranchFocus: number;
  readonly apiKeyProvider: Uint8Array;
  readonly apiKeyProviderAnchor: number;
  readonly apiKeyProviderFocus: number;
  readonly apiKeyValue: Uint8Array;
  readonly apiKeyValueAnchor: number;
  readonly apiKeyValueFocus: number;
  readonly nextWorkspaceId: number;
  readonly nextSessionId: number;
  readonly nextWorktreeId: number;
  readonly nextItemId: number;
  readonly nextDiffId: number;
  readonly nextAgentId: number;
  readonly nextPluginId: number;
  readonly nextAuthId: number;
  readonly runLog: Uint8Array;
  readonly settingsTab: SettingsTab;
  readonly themeScheme: ThemeScheme;
  readonly composerHeight: number;
  readonly chatPalette: ChatPalette;
  readonly chromeDim: number;
  readonly wallpaperPath: Uint8Array;
  readonly wallpaperPathAnchor: number;
  readonly wallpaperPathFocus: number;
  readonly workMode: WorkMode;
  readonly models: readonly ModelRow[];
  readonly selectedModelId: number;
  readonly selectedModelFull: Uint8Array;
  readonly nextModelId: number;
  readonly appVersion: Uint8Array;
  readonly updateReady: boolean;
}

export type Msg =
  | { readonly kind: "env_home"; readonly value: Uint8Array }
  | { readonly kind: "env_root"; readonly value: Uint8Array }
  | { readonly kind: "refresh" }
  | { readonly kind: "tab_chat" }
  | { readonly kind: "tab_terminal" }
  | { readonly kind: "tab_diff" }
  | { readonly kind: "tab_agents" }
  | { readonly kind: "tab_settings" }
  | { readonly kind: "sidebar_workspaces" }
  | { readonly kind: "sidebar_sessions" }
  | { readonly kind: "sidebar_worktrees" }
  | { readonly kind: "sidebar_close" }
  | { readonly kind: "select_workspace"; readonly id: number }
  | { readonly kind: "select_session"; readonly id: number }
  | { readonly kind: "select_worktree"; readonly id: number }
  | { readonly kind: "select_diff_file"; readonly id: number }
  | { readonly kind: "select_agent"; readonly id: number }
  | { readonly kind: "draft_edit"; readonly edit: TextInputEvent }
  | { readonly kind: "agent_draft_edit"; readonly edit: TextInputEvent }
  | { readonly kind: "term_edit"; readonly edit: TextInputEvent }
  | { readonly kind: "wt_path_edit"; readonly edit: TextInputEvent }
  | { readonly kind: "wt_branch_edit"; readonly edit: TextInputEvent }
  | { readonly kind: "api_key_provider_edit"; readonly edit: TextInputEvent }
  | { readonly kind: "api_key_value_edit"; readonly edit: TextInputEvent }
  | { readonly kind: "send" }
  | { readonly kind: "cancel_run" }
  | { readonly kind: "new_session" }
  | { readonly kind: "reload_diff" }
  | { readonly kind: "reload_agents" }
  | { readonly kind: "add_worktree" }
  | { readonly kind: "term_start" }
  | { readonly kind: "term_stop" }
  | { readonly kind: "term_submit" }
  | { readonly kind: "start_agent1" }
  | { readonly kind: "start_agent2" }
  | { readonly kind: "save_api_key" }
  | { readonly kind: "settings_theme" }
  | { readonly kind: "settings_plugins" }
  | { readonly kind: "settings_account" }
  | { readonly kind: "theme_light" }
  | { readonly kind: "theme_dark" }
  | { readonly kind: "theme_system" }
  | { readonly kind: "palette_pi_web" }
  | { readonly kind: "palette_pi_dark" }
  | { readonly kind: "palette_pi_cyan" }
  | { readonly kind: "palette_pi_accent" }
  | { readonly kind: "palette_pi_violet" }
  | { readonly kind: "palette_pi_light" }
  | { readonly kind: "chrome_dim_none" }
  | { readonly kind: "chrome_dim_light" }
  | { readonly kind: "chrome_dim_heavy" }
  | { readonly kind: "wallpaper_path_edit"; readonly edit: TextInputEvent }
  | { readonly kind: "mode_plan" }
  | { readonly kind: "mode_ask" }
  | { readonly kind: "mode_everything" }
  | { readonly kind: "select_model"; readonly id: number }
  | { readonly kind: "check_update" }
  | { readonly kind: "relaunch_app" }
  | {
      readonly kind: "composer_dragged";
      readonly sourceId: number;
      readonly phase: number;
      readonly x: number;
      readonly y: number;
      readonly viewWidth: number;
      readonly viewHeight: number;
    }
  | { readonly kind: "select_plugin"; readonly id: number }
  | { readonly kind: "toggle_selected_plugin" }
  | { readonly kind: "reload_plugins" }
  | { readonly kind: "select_auth"; readonly id: number }
  | { readonly kind: "logout_selected" }
  | { readonly kind: "reload_auth" }
  | { readonly kind: "catalog_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "catalog_err"; readonly reason: Uint8Array }
  | { readonly kind: "sessions_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "sessions_err"; readonly reason: Uint8Array }
  | { readonly kind: "timeline_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "timeline_err"; readonly reason: Uint8Array }
  | { readonly kind: "worktrees_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "worktrees_err"; readonly reason: Uint8Array }
  | { readonly kind: "diff_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "diff_err"; readonly reason: Uint8Array }
  | { readonly kind: "agents_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "agents_err"; readonly reason: Uint8Array }
  | { readonly kind: "plugins_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "plugins_err"; readonly reason: Uint8Array }
  | { readonly kind: "auth_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "auth_err"; readonly reason: Uint8Array }
  | { readonly kind: "models_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "models_err"; readonly reason: Uint8Array }
  | { readonly kind: "update_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "update_err"; readonly reason: Uint8Array }
  | { readonly kind: "module_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "module_err"; readonly reason: Uint8Array }
  | { readonly kind: "run_line"; readonly line: Uint8Array }
  | { readonly kind: "run_exit"; readonly code: number }
  | { readonly kind: "run_err"; readonly reason: Uint8Array }
  | { readonly kind: "agent1_line"; readonly line: Uint8Array }
  | { readonly kind: "agent1_exit"; readonly code: number }
  | { readonly kind: "agent1_err"; readonly reason: Uint8Array }
  | { readonly kind: "agent2_line"; readonly line: Uint8Array }
  | { readonly kind: "agent2_exit"; readonly code: number }
  | { readonly kind: "agent2_err"; readonly reason: Uint8Array }
  | {
      readonly kind: "pty_event";
      readonly key: Uint8Array;
      readonly state: PtyState;
      readonly bytes: Uint8Array;
      readonly code: number;
      readonly reason: PtyExitReason;
      readonly signal: number;
      readonly droppedWrites: number;
    };

export const viewUnbound = [
  "env_home",
  "env_root",
  "catalog_done",
  "catalog_err",
  "sessions_done",
  "sessions_err",
  "timeline_done",
  "timeline_err",
  "worktrees_done",
  "worktrees_err",
  "diff_done",
  "diff_err",
  "agents_done",
  "agents_err",
  "plugins_done",
  "plugins_err",
  "auth_done",
  "auth_err",
  "models_done",
  "models_err",
  "update_done",
  "update_err",
  "module_done",
  "module_err",
  "run_line",
  "run_exit",
  "run_err",
  "agent1_line",
  "agent1_exit",
  "agent1_err",
  "agent2_line",
  "agent2_exit",
  "agent2_err",
  "pty_event",
  "nextWorkspaceId",
  "nextSessionId",
  "nextWorktreeId",
  "nextItemId",
  "nextDiffId",
  "nextAgentId",
  "nextPluginId",
  "nextAuthId",
  "home",
  "root",
  "bridge",
  "python",
  "runLog",
  "agent1Log",
  "agent2Log",
  "selectedDirname",
  "selectedCwd",
  "selectedSessionPath",
  "draftAnchor",
  "draftFocus",
  "agentDraftAnchor",
  "agentDraftFocus",
  "termDraftAnchor",
  "termDraftFocus",
  "wtPathAnchor",
  "wtPathFocus",
  "wtBranchAnchor",
  "wtBranchFocus",
  "apiKeyProviderAnchor",
  "apiKeyProviderFocus",
  "apiKeyValueAnchor",
  "apiKeyValueFocus",
  "themeScheme",
  "settingsTab",
  "selectedPluginId",
  "selectedAuthId",
  "wallpaperPathAnchor",
  "wallpaperPathFocus",
  "nextModelId",
  "selectedModelFull",
  "appVersion",
  "status",
  "statusText",
  "mainTab",
  "shellRunning",
  "agent1Running",
  "agent2Running",
  "updateReady",
  "canSend",
  "canRefreshDiff",
  "canAddWorktree",
  "canStartAgent1",
  "canStartAgent2",
  "canSaveApiKey",
] as const;

export const envMsgs = [
  { env: "HOME", msg: "env_home" },
  { env: "PI_NATIVE_ROOT", msg: "env_root" },
] as const;

const EMPTY = asciiBytes("");
const PYTHON = asciiBytes("python3");
const TAB = 9;
const NL = 10;
const APP_VERSION = asciiBytes("0.2.7");
const RELEASES_URL = asciiBytes("https://github.com/linuxing3/pi-native/releases");
const COMPOSER_MIN_HEIGHT = 72;
const COMPOSER_MAX_HEIGHT = 280;
const COMPOSER_DEFAULT_HEIGHT = 110;

function joinPath(root: Uint8Array, rel: Uint8Array): Uint8Array {
  if (root.length === 0) return rel;
  if (root.length > 0 && root[root.length - 1] === 47) {
    const out = new Uint8Array(root.length + rel.length);
    out.set(root, 0);
    out.set(rel, root.length);
    return out;
  }
  const out = new Uint8Array(root.length + 1 + rel.length);
  out.set(root, 0);
  out[root.length] = 47;
  out.set(rel, root.length + 1);
  return out;
}

function defaultBridge(root: Uint8Array): Uint8Array {
  return joinPath(root, asciiBytes("scripts/pi_bridge.py"));
}

function appendBytes(base: Uint8Array, extra: Uint8Array): Uint8Array {
  const out = new Uint8Array(base.length + extra.length);
  for (let i = 0; i < base.length; i++) out[i] = base[i];
  for (let i = 0; i < extra.length; i++) out[base.length + i] = extra[i];
  return out;
}

function appendByte(base: Uint8Array, byte: number): Uint8Array {
  const out = new Uint8Array(base.length + 1);
  for (let i = 0; i < base.length; i++) out[i] = base[i];
  out[base.length] = byte;
  return out;
}

function joinTab(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + 1 + b.length);
  for (let i = 0; i < a.length; i++) out[i] = a[i];
  out[a.length] = TAB;
  for (let i = 0; i < b.length; i++) out[a.length + 1 + i] = b[i];
  return out;
}

function modeBytes(mode: WorkMode): Uint8Array {
  if (mode === "ask") return asciiBytes("ask");
  if (mode === "plan") return asciiBytes("plan");
  return asciiBytes("everything");
}

function encodeRunStdin(mode: WorkMode, modelId: Uint8Array, prompt: Uint8Array): Uint8Array {
  const header = joinTab(modeBytes(mode), modelId);
  return appendBytes(appendByte(header, NL), prompt);
}

interface PaletteConfig {
  readonly colorScheme: "light" | "dark";
  readonly accent: string;
}

function paletteConfig(palette: ChatPalette): PaletteConfig {
  if (palette === "pi_web") return { colorScheme: "light", accent: "#6430d8" };
  if (palette === "pi_cyan") return { colorScheme: "dark", accent: "#00d7ff" };
  if (palette === "pi_accent") return { colorScheme: "dark", accent: "#5f87ff" };
  if (palette === "pi_violet") return { colorScheme: "dark", accent: "#9575cd" };
  if (palette === "pi_light") return { colorScheme: "light", accent: "#5a8080" };
  return { colorScheme: "dark", accent: "#8abeb7" }; // pi_dark
}

function joinTab3(a: Uint8Array, b: Uint8Array, c: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + 1 + b.length + 1 + c.length);
  let pos = 0;
  for (let i = 0; i < a.length; i++) {
    out[pos] = a[i];
    pos = pos + 1;
  }
  out[pos] = TAB;
  pos = pos + 1;
  for (let i = 0; i < b.length; i++) {
    out[pos] = b[i];
    pos = pos + 1;
  }
  out[pos] = TAB;
  pos = pos + 1;
  for (let i = 0; i < c.length; i++) {
    out[pos] = c[i];
    pos = pos + 1;
  }
  return out;
}

function itemFlags(kind: ItemKind): {
  readonly isUser: boolean;
  readonly isAssistant: boolean;
  readonly isTool: boolean;
  readonly isMeta: boolean;
} {
  return {
    isUser: kind === "user",
    isAssistant: kind === "assistant",
    isTool: kind === "tool",
    isMeta: kind === "meta",
  };
}

export function statusLine(model: Model): Uint8Array {
  return model.statusText;
}

export function workspaceTitle(model: Model): Uint8Array {
  const ws = model.workspaces.find((w) => w.id === model.selectedWorkspaceId);
  if (ws === undefined) return asciiBytes("No workspace");
  return ws.display;
}

export function sessionTitle(model: Model): Uint8Array {
  const row = model.sessions.find((s) => s.id === model.selectedSessionId);
  if (row === undefined) return asciiBytes("No session");
  if (row.stamp.length > 0) return row.stamp;
  return row.sessionId;
}

export function cwdLabel(model: Model): Uint8Array {
  if (model.selectedCwd.length === 0) return asciiBytes("(no cwd)");
  return model.selectedCwd;
}

export function themeLabel(model: Model): Uint8Array {
  if (model.themeScheme === "light") return asciiBytes("Light");
  if (model.themeScheme === "dark") return asciiBytes("Dark");
  return asciiBytes("System");
}

export function settingsTitle(model: Model): Uint8Array {
  if (model.settingsTab === "theme") return asciiBytes("Theme");
  if (model.settingsTab === "plugins") return asciiBytes("Plugins");
  return asciiBytes("Account");
}

export function shellStatus(model: Model): Uint8Array {
  if (model.shellRunning) return utf8Bytes("shell running");
  return asciiBytes("shell stopped");
}

export function isChatTab(model: Model): boolean {
  return model.mainTab === "chat";
}

export function isTerminalTab(model: Model): boolean {
  return model.mainTab === "terminal";
}

export function isDiffTab(model: Model): boolean {
  return model.mainTab === "diff";
}

export function isAgentsTab(model: Model): boolean {
  return model.mainTab === "agents";
}

export function isSettingsTab(model: Model): boolean {
  return model.mainTab === "settings";
}

export function isThemeTab(model: Model): boolean {
  return model.settingsTab === "theme";
}

export function isPluginsTab(model: Model): boolean {
  return model.settingsTab === "plugins";
}

export function isAccountTab(model: Model): boolean {
  return model.settingsTab === "account";
}

export function isThemeLight(model: Model): boolean {
  return model.themeScheme === "light";
}

export function isThemeDark(model: Model): boolean {
  return model.themeScheme === "dark";
}

export function isThemeSystem(model: Model): boolean {
  return model.themeScheme === "system";
}

export function canSend(model: Model): boolean {
  return (
    model.status !== "running" &&
    model.status !== "loading" &&
    model.selectedSessionPath.length > 0 &&
    trimAsciiSpaces(model.draft).length > 0
  );
}

export function canCancel(model: Model): boolean {
  return model.status === "running";
}

export function canStartShell(model: Model): boolean {
  return !model.shellRunning;
}

export function canStopShell(model: Model): boolean {
  return model.shellRunning;
}

export function canRefreshDiff(model: Model): boolean {
  return model.selectedCwd.length > 0 && model.status !== "loading";
}

export function canAddWorktree(model: Model): boolean {
  return (
    model.selectedCwd.length > 0 &&
    trimAsciiSpaces(model.wtPathDraft).length > 0 &&
    trimAsciiSpaces(model.wtBranchDraft).length > 0
  );
}

export function canStartAgent1(model: Model): boolean {
  if (model.agent1Running) return false;
  if (model.selectedAgentId < 0) return false;
  if (model.selectedCwd.length === 0) return false;
  return trimAsciiSpaces(model.agentDraft).length > 0;
}

export function canStartAgent2(model: Model): boolean {
  if (model.agent2Running) return false;
  if (model.selectedAgentId < 0) return false;
  if (model.selectedCwd.length === 0) return false;
  return trimAsciiSpaces(model.agentDraft).length > 0;
}

export function canTogglePlugin(model: Model): boolean {
  if (model.selectedPluginId < 0) return false;
  const row = model.plugins.find((p) => p.id === model.selectedPluginId);
  if (row === undefined) return false;
  return fieldEq(row.kind, asciiBytes("package"));
}

export function canLogout(model: Model): boolean {
  return model.selectedAuthId >= 0;
}

export function canSaveApiKey(model: Model): boolean {
  return (
    trimAsciiSpaces(model.apiKeyProvider).length > 0 &&
    trimAsciiSpaces(model.apiKeyValue).length > 0
  );
}

export function loginHint(_model: Model): Uint8Array {
  return utf8Bytes("Login: run `pi` in a terminal, then /login — or set an API key below");
}

export function hasDiffFiles(model: Model): boolean {
  return model.diffFiles.length > 0;
}

export function themeState(model: Model): ThemeState {
  const palette = paletteConfig(model.chatPalette);
  const colorScheme = model.themeScheme === "system" ? palette.colorScheme : model.themeScheme;
  return {
    pack: "geist",
    colorScheme,
    accent: palette.accent,
  };
}

export function modelLabel(model: Model): Uint8Array {
  if (model.selectedModelId < 0) return asciiBytes("(default model)");
  const row = model.models.find((m) => m.id === model.selectedModelId);
  if (row === undefined) return asciiBytes("(default model)");
  return row.fullId;
}

export function hasModels(model: Model): boolean {
  return model.models.length > 0;
}

export function canRelaunch(model: Model): boolean {
  return model.updateReady;
}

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

function shortBytes(src: Uint8Array, maxBytes: number): Uint8Array {
  if (src.length === 0) return utf8Bytes("—");
  if (src.length <= maxBytes) return src;
  let cut = maxBytes;
  while (cut > 0 && (src[cut] & 0xc0) === 0x80) cut = cut - 1;
  const out = new Uint8Array(cut);
  for (let i = 0; i < cut; i++) out[i] = src[i];
  return out;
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

export function chromeCrumb(model: Model): Uint8Array {
  const parts: Uint8Array[] = [
    asciiBytes("Pi Native"),
    viewLabel(model.mainTab),
    shortBytes(workspaceTitle(model), 24),
  ];
  if (model.mainTab === "chat") {
    parts.push(shortBytes(sessionTitle(model), 28));
  }
  return joinAsciiSep(parts, utf8Bytes(" · "));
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
  const nBytes = asciiBytes(String(n));
  return joinAsciiSep(
    [
      asciiBytes("Beginning of session"),
      joinAsciiSep(
        [asciiBytes("Showing messages 1-"), nBytes, asciiBytes(" of "), nBytes],
        EMPTY,
      ),
    ],
    utf8Bytes(" · "),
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

export function initialModel(): Model {
  return {
    home: EMPTY,
    root: EMPTY,
    bridge: EMPTY,
    python: PYTHON,
    status: "idle",
    statusText: asciiBytes("set PI_NATIVE_ROOT and open a workspace"),
    mainTab: "chat",
    sidebarPanel: "none",
    workspaces: [],
    sessions: [],
    worktrees: [],
    items: [],
    diffFiles: [],
    agents: [],
    plugins: [],
    authRows: [],
    selectedWorkspaceId: -1,
    selectedSessionId: -1,
    selectedWorktreeId: -1,
    selectedDiffFileId: -1,
    selectedAgentId: -1,
    selectedPluginId: -1,
    selectedAuthId: -1,
    selectedDirname: EMPTY,
    selectedCwd: EMPTY,
    selectedSessionPath: EMPTY,
    draft: EMPTY,
    draftAnchor: 0,
    draftFocus: 0,
    agentDraft: EMPTY,
    agentDraftAnchor: 0,
    agentDraftFocus: 0,
    termDraft: EMPTY,
    termDraftAnchor: 0,
    termDraftFocus: 0,
    termOut: EMPTY,
    shellRunning: false,
    agent1Running: false,
    agent2Running: false,
    agent1Log: EMPTY,
    agent2Log: EMPTY,
    wtPathDraft: EMPTY,
    wtPathAnchor: 0,
    wtPathFocus: 0,
    wtBranchDraft: EMPTY,
    wtBranchAnchor: 0,
    wtBranchFocus: 0,
    apiKeyProvider: EMPTY,
    apiKeyProviderAnchor: 0,
    apiKeyProviderFocus: 0,
    apiKeyValue: EMPTY,
    apiKeyValueAnchor: 0,
    apiKeyValueFocus: 0,
    nextWorkspaceId: 1,
    nextSessionId: 1,
    nextWorktreeId: 1,
    nextItemId: 1,
    nextDiffId: 1,
    nextAgentId: 1,
    nextPluginId: 1,
    nextAuthId: 1,
    runLog: EMPTY,
    settingsTab: "theme",
    themeScheme: "system",
    composerHeight: COMPOSER_DEFAULT_HEIGHT,
    chatPalette: "pi_web",
    chromeDim: 0,
    wallpaperPath: EMPTY,
    wallpaperPathAnchor: 0,
    wallpaperPathFocus: 0,
    workMode: "everything",
    models: [],
    selectedModelId: -1,
    selectedModelFull: EMPTY,
    nextModelId: 1,
    appVersion: APP_VERSION,
    updateReady: false,
  };
}

function splitLines(body: Uint8Array): Uint8Array[] {
  const lines: Uint8Array[] = [];
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    if (body[i] === NL) {
      lines.push(body.subarray(start, i));
      start = i + 1;
    }
  }
  if (start < body.length) lines.push(body.subarray(start));
  return lines;
}

function splitTabs(line: Uint8Array): Uint8Array[] {
  const parts: Uint8Array[] = [];
  let start = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === TAB) {
      parts.push(line.subarray(start, i));
      start = i + 1;
    }
  }
  parts.push(line.subarray(start));
  return parts;
}

function fieldEq(field: Uint8Array, lit: Uint8Array): boolean {
  if (field.length !== lit.length) return false;
  for (let i = 0; i < field.length; i++) {
    if (field[i] !== lit[i]) return false;
  }
  return true;
}

interface WorkspaceRaw {
  readonly dirname: Uint8Array;
  readonly display: Uint8Array;
  readonly cwd: Uint8Array;
  readonly countLabel: Uint8Array;
}

interface SessionRaw {
  readonly sessionId: Uint8Array;
  readonly path: Uint8Array;
  readonly stamp: Uint8Array;
  readonly preview: Uint8Array;
}

interface WorktreeRaw {
  readonly path: Uint8Array;
  readonly head: Uint8Array;
  readonly branch: Uint8Array;
}

interface TimelineRaw {
  readonly kind: ItemKind;
  readonly label: Uint8Array;
  readonly body: Uint8Array;
}

interface DiffRaw {
  readonly path: Uint8Array;
  readonly source: Uint8Array;
  readonly addedSpec: Uint8Array;
  readonly removedSpec: Uint8Array;
}

interface AgentRaw {
  readonly sid: Uint8Array;
  readonly path: Uint8Array;
  readonly display: Uint8Array;
  readonly preview: Uint8Array;
}

interface PluginRaw {
  readonly name: Uint8Array;
  readonly kind: Uint8Array;
  readonly state: Uint8Array;
}

interface AuthRaw {
  readonly provider: Uint8Array;
  readonly credType: Uint8Array;
  readonly expires: Uint8Array;
}

function parseWorkspaces(body: Uint8Array): readonly WorkspaceRaw[] {
  const rows: WorkspaceRaw[] = [];
  const lines = splitLines(body);
  for (let i = 0; i < lines.length; i++) {
    const cols = splitTabs(lines[i]);
    if (cols.length < 5) continue;
    if (!fieldEq(cols[0], asciiBytes("W"))) continue;
    rows.push({
      dirname: cols[1],
      display: cols[2],
      cwd: cols[3],
      countLabel: cols[4],
    });
  }
  return rows;
}

function parseSessions(body: Uint8Array): readonly SessionRaw[] {
  const rows: SessionRaw[] = [];
  const lines = splitLines(body);
  for (let i = 0; i < lines.length; i++) {
    const cols = splitTabs(lines[i]);
    if (cols.length < 5) continue;
    if (!fieldEq(cols[0], asciiBytes("S"))) continue;
    rows.push({
      sessionId: cols[1],
      path: cols[2],
      stamp: cols[3],
      preview: cols[4],
    });
  }
  return rows;
}

function parseWorktrees(body: Uint8Array): readonly WorktreeRaw[] {
  const rows: WorktreeRaw[] = [];
  const lines = splitLines(body);
  for (let i = 0; i < lines.length; i++) {
    const cols = splitTabs(lines[i]);
    if (cols.length < 4) continue;
    if (!fieldEq(cols[0], asciiBytes("T"))) continue;
    rows.push({
      path: cols[1],
      head: cols[2],
      branch: cols[3],
    });
  }
  return rows;
}

function itemKindFrom(role: Uint8Array): ItemKind {
  if (fieldEq(role, asciiBytes("user"))) return "user";
  if (fieldEq(role, asciiBytes("assistant"))) return "assistant";
  if (fieldEq(role, asciiBytes("tool"))) return "tool";
  if (fieldEq(role, asciiBytes("meta"))) return "meta";
  return "system";
}

function expandRecordNewlines(field: Uint8Array): Uint8Array {
  // Bridge maps newlines to ASCII RS (0x1e) inside tab-separated fields.
  let needs = false;
  for (let i = 0; i < field.length; i++) {
    if (field[i] === 30) {
      needs = true;
      break;
    }
  }
  if (!needs) return field;
  const out = new Uint8Array(field.length);
  for (let i = 0; i < field.length; i++) {
    out[i] = field[i] === 30 ? 10 : field[i];
  }
  return out;
}

function parseTimeline(body: Uint8Array): readonly TimelineRaw[] {
  const items: TimelineRaw[] = [];
  const lines = splitLines(body);
  for (let i = 0; i < lines.length; i++) {
    const cols = splitTabs(lines[i]);
    if (cols.length < 4) continue;
    if (!fieldEq(cols[0], asciiBytes("M"))) continue;
    items.push({
      kind: itemKindFrom(cols[1]),
      label: cols[2],
      body: expandRecordNewlines(cols[3]),
    });
  }
  return items;
}

function parseDiff(body: Uint8Array): readonly DiffRaw[] {
  const files: DiffRaw[] = [];
  const lines = splitLines(body);
  let curPath = EMPTY;
  let curAdded = EMPTY;
  let curRemoved = EMPTY;
  let curBody = EMPTY;
  for (let i = 0; i < lines.length; i++) {
    const cols = splitTabs(lines[i]);
    if (cols.length >= 1 && fieldEq(cols[0], asciiBytes("F"))) {
      if (curPath.length > 0) {
        files.push({
          path: curPath,
          source: curBody,
          addedSpec: curAdded,
          removedSpec: curRemoved,
        });
      }
      curPath = cols.length >= 2 ? cols[1] : EMPTY;
      curAdded = cols.length >= 3 ? cols[2] : EMPTY;
      curRemoved = cols.length >= 4 ? cols[3] : EMPTY;
      curBody = EMPTY;
      continue;
    }
    if (cols.length >= 1 && fieldEq(cols[0], asciiBytes("B"))) {
      if (cols.length >= 2) {
        if (curBody.length > 0) curBody = appendByte(curBody, NL);
        curBody = appendBytes(curBody, cols[1]);
      }
      continue;
    }
    if (cols.length >= 1 && fieldEq(cols[0], asciiBytes("E"))) {
      if (curPath.length > 0) {
        files.push({
          path: curPath,
          source: curBody,
          addedSpec: curAdded,
          removedSpec: curRemoved,
        });
      }
      curPath = EMPTY;
      curAdded = EMPTY;
      curRemoved = EMPTY;
      curBody = EMPTY;
    }
  }
  if (curPath.length > 0) {
    files.push({
      path: curPath,
      source: curBody,
      addedSpec: curAdded,
      removedSpec: curRemoved,
    });
  }
  return files;
}

function parseAgents(body: Uint8Array): readonly AgentRaw[] {
  const rows: AgentRaw[] = [];
  const lines = splitLines(body);
  for (let i = 0; i < lines.length; i++) {
    const cols = splitTabs(lines[i]);
    if (cols.length < 5) continue;
    if (!fieldEq(cols[0], asciiBytes("G"))) continue;
    rows.push({
      sid: cols[1],
      path: cols[2],
      display: cols[3],
      preview: cols[4],
    });
  }
  return rows;
}

function parsePlugins(body: Uint8Array): readonly PluginRaw[] {
  const rows: PluginRaw[] = [];
  const lines = splitLines(body);
  for (let i = 0; i < lines.length; i++) {
    const cols = splitTabs(lines[i]);
    if (cols.length < 4) continue;
    if (!fieldEq(cols[0], asciiBytes("P"))) continue;
    rows.push({
      name: cols[1],
      kind: cols[2],
      state: cols[3],
    });
  }
  return rows;
}

interface ModelRaw {
  readonly fullId: Uint8Array;
  readonly provider: Uint8Array;
  readonly selected: boolean;
}

function parseModelRows(body: Uint8Array): readonly ModelRaw[] {
  const rows: ModelRaw[] = [];
  const lines = splitLines(body);
  for (let i = 0; i < lines.length; i++) {
    const cols = splitTabs(lines[i]);
    if (cols.length < 4) continue;
    if (!fieldEq(cols[0], asciiBytes("L"))) continue;
    rows.push({
      fullId: cols[1],
      provider: cols[2],
      selected: fieldEq(cols[3], asciiBytes("1")),
    });
  }
  return rows;
}

function parseAuth(body: Uint8Array): readonly AuthRaw[] {
  const rows: AuthRaw[] = [];
  const lines = splitLines(body);
  for (let i = 0; i < lines.length; i++) {
    const cols = splitTabs(lines[i]);
    if (cols.length < 4) continue;
    if (!fieldEq(cols[0], asciiBytes("A"))) continue;
    rows.push({
      provider: cols[1],
      credType: cols[2],
      expires: cols[3],
    });
  }
  return rows;
}

function statusFromRunLine(line: Uint8Array): Uint8Array {
  const cols = splitTabs(line);
  if (cols.length === 0) return line;
  if (fieldEq(cols[0], asciiBytes("STATUS"))) {
    if (cols.length >= 2 && fieldEq(cols[1], asciiBytes("starting"))) {
      return utf8Bytes("starting pi…");
    }
    if (cols.length >= 2 && fieldEq(cols[1], asciiBytes("pi_running"))) {
      return utf8Bytes("pi running…");
    }
    if (cols.length >= 2 && fieldEq(cols[1], asciiBytes("timeout"))) {
      return asciiBytes("pi timed out");
    }
    if (cols.length >= 2 && fieldEq(cols[1], asciiBytes("spawn_failed"))) {
      if (cols.length >= 3) return cols[2];
      return asciiBytes("pi spawn failed");
    }
    if (cols.length >= 2 && fieldEq(cols[1], asciiBytes("exit"))) {
      if (cols.length >= 3) {
        if (fieldEq(cols[2], asciiBytes("0"))) return asciiBytes("pi finished");
        return asciiBytes("pi exited with error");
      }
      return asciiBytes("pi finished");
    }
    if (cols.length >= 2) return cols[1];
  }
  if (fieldEq(cols[0], asciiBytes("OUT"))) {
    if (cols.length >= 2) return cols[1];
  }
  if (fieldEq(cols[0], asciiBytes("ERR"))) {
    if (cols.length >= 2) return cols[1];
  }
  if (fieldEq(cols[0], asciiBytes("OK"))) {
    return utf8Bytes("pi running…");
  }
  return line;
}

function appendUserItem(model: Model, body: Uint8Array): Model {
  const flags = itemFlags("user");
  const item: TimelineItem = {
    id: model.nextItemId,
    kind: "user",
    label: asciiBytes("text"),
    body,
    isUser: flags.isUser,
    isAssistant: flags.isAssistant,
    isTool: flags.isTool,
    isMeta: flags.isMeta,
  };
  const nextId = model.nextItemId < 1000000 ? model.nextItemId + 1 : model.nextItemId;
  const items: TimelineItem[] = [];
  for (let i = 0; i < model.items.length; i++) {
    items.push(model.items[i]);
  }
  items.push(item);
  return {
    ...model,
    items,
    nextItemId: nextId,
  };
}

function prepWorkspaces(model: Model): Model {
  return {
    ...model,
    status: "loading",
    statusText: asciiBytes("loading workspaces"),
    workspaces: [],
    sessions: [],
    worktrees: [],
    items: [],
    selectedWorkspaceId: -1,
    selectedSessionId: -1,
    selectedWorktreeId: -1,
    selectedDirname: EMPTY,
    selectedCwd: EMPTY,
    selectedSessionPath: EMPTY,
  };
}

function prepSessions(model: Model, dirname: Uint8Array): Model {
  return {
    ...model,
    status: "loading",
    statusText: asciiBytes("loading sessions"),
    sessions: [],
    items: [],
    selectedSessionId: -1,
    selectedSessionPath: EMPTY,
    selectedDirname: dirname,
  };
}

function prepTimeline(model: Model, path: Uint8Array): Model {
  return {
    ...model,
    status: "loading",
    statusText: asciiBytes("loading timeline"),
    items: [],
    selectedSessionPath: path,
  };
}

function prepWorktrees(model: Model): Model {
  return {
    ...model,
    status: "loading",
    statusText: asciiBytes("loading worktrees"),
    worktrees: [],
    selectedWorktreeId: -1,
  };
}

function prepDiff(model: Model): Model {
  return {
    ...model,
    status: "loading",
    statusText: asciiBytes("loading diff"),
    diffFiles: [],
    selectedDiffFileId: -1,
  };
}

function prepAgents(model: Model): Model {
  return {
    ...model,
    status: "loading",
    statusText: asciiBytes("loading agents"),
    agents: [],
    selectedAgentId: -1,
  };
}

export function update(model: Model, msg: Msg): Model | [Model, Cmd<Msg>] {
  switch (msg.kind) {
    case "env_home":
      return { ...model, home: msg.value };
    case "env_root": {
      const bridge = defaultBridge(msg.value);
      const next = prepWorkspaces({ ...model, root: msg.value, bridge });
      if (bridge.length === 0) {
        return {
          ...next,
          status: "failed",
          statusText: asciiBytes("PI_NATIVE_ROOT missing"),
        };
      }
      return [
        next,
        Cmd.batch([
          Cmd.spawn([next.python, next.bridge, asciiBytes("list-workspaces")], {
            key: "catalog",
            collect: true,
            exit: "catalog_done",
            err: "catalog_err",
          }),
          Cmd.spawn([next.python, next.bridge, asciiBytes("list-models")], {
            key: "models",
            collect: true,
            exit: "models_done",
            err: "models_err",
          }),
        ]),
      ];
    }
    case "refresh": {
      if (model.bridge.length === 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("PI_NATIVE_ROOT missing"),
        };
      }
      const next = prepWorkspaces(model);
      return [
        next,
        Cmd.batch([
          Cmd.spawn([next.python, next.bridge, asciiBytes("list-workspaces")], {
            key: "catalog",
            collect: true,
            exit: "catalog_done",
            err: "catalog_err",
          }),
          Cmd.spawn([next.python, next.bridge, asciiBytes("list-models")], {
            key: "models",
            collect: true,
            exit: "models_done",
            err: "models_err",
          }),
        ]),
      ];
    }
    case "tab_chat":
      return { ...model, mainTab: "chat", statusText: asciiBytes("chat") };
    case "tab_terminal":
      return {
        ...model,
        mainTab: "terminal",
        sidebarPanel: "none",
        statusText: shellStatus(model),
      };
    case "tab_diff": {
      if (model.selectedCwd.length === 0) {
        return {
          ...model,
          mainTab: "diff",
          sidebarPanel: "none",
          statusText: asciiBytes("select a workspace first"),
        };
      }
      const next = prepDiff({ ...model, mainTab: "diff", sidebarPanel: "none" });
      return [
        next,
        Cmd.spawn([next.python, next.bridge, asciiBytes("git-diff")], {
          key: "diff",
          stdin: next.selectedCwd,
          collect: true,
          exit: "diff_done",
          err: "diff_err",
        }),
      ];
    }
    case "tab_agents": {
      const next = prepAgents({ ...model, mainTab: "agents", sidebarPanel: "none" });
      return [
        next,
        Cmd.spawn([next.python, next.bridge, asciiBytes("list-agents")], {
          key: "agents",
          collect: true,
          exit: "agents_done",
          err: "agents_err",
        }),
      ];
    }
    case "tab_settings": {
      const next = {
        ...model,
        mainTab: "settings" as MainTab,
        sidebarPanel: "none" as SidebarPanel,
        settingsTab: "theme" as SettingsTab,
        statusText: asciiBytes("settings"),
      };
      return [
        next,
        Cmd.batch([
          Cmd.spawn([next.python, next.bridge, asciiBytes("list-plugins")], {
            key: "plugins",
            collect: true,
            exit: "plugins_done",
            err: "plugins_err",
          }),
          Cmd.spawn([next.python, next.bridge, asciiBytes("list-auth")], {
            key: "auth",
            collect: true,
            exit: "auth_done",
            err: "auth_err",
          }),
          Cmd.spawn([next.python, next.bridge, asciiBytes("list-models")], {
            key: "models",
            collect: true,
            exit: "models_done",
            err: "models_err",
          }),
        ]),
      ];
    }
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
    case "select_workspace": {
      const ws = model.workspaces.find((w) => w.id === msg.id);
      if (ws === undefined) return model;
      const next = prepWorktrees(
        prepSessions(
          {
            ...model,
            selectedWorkspaceId: ws.id,
            selectedCwd: ws.cwd,
          },
          ws.dirname,
        ),
      );
      return [
        next,
        Cmd.batch([
          Cmd.spawn(
            [next.python, next.bridge, asciiBytes("list-sessions"), ws.dirname],
            {
              key: "sessions",
              collect: true,
              exit: "sessions_done",
              err: "sessions_err",
            },
          ),
          Cmd.spawn(
            [next.python, next.bridge, asciiBytes("list-worktrees")],
            {
              key: "worktrees",
              stdin: ws.cwd,
              collect: true,
              exit: "worktrees_done",
              err: "worktrees_err",
            },
          ),
        ]),
      ];
    }
    case "select_session": {
      const row = model.sessions.find((s) => s.id === msg.id);
      if (row === undefined) return model;
      const next = prepTimeline({ ...model, selectedSessionId: row.id }, row.path);
      return [
        next,
        Cmd.spawn(
          [
            next.python,
            next.bridge,
            asciiBytes("dump-timeline"),
            row.path,
            asciiBytes("80"),
          ],
          {
            key: "timeline",
            collect: true,
            exit: "timeline_done",
            err: "timeline_err",
          },
        ),
      ];
    }
    case "select_worktree": {
      const row = model.worktrees.find((w) => w.id === msg.id);
      if (row === undefined) return model;
      return {
        ...model,
        selectedWorktreeId: row.id,
        selectedCwd: row.path,
        statusText: row.branch,
      };
    }
    case "select_diff_file":
      return { ...model, selectedDiffFileId: msg.id };
    case "select_agent":
      return { ...model, selectedAgentId: msg.id };
    case "draft_edit": {
      const edited = applyTextInputEvent(
        {
          text: model.draft,
          selection: { anchor: model.draftAnchor, focus: model.draftFocus },
          composition: null,
        },
        msg.edit,
        4000,
      );
      if (edited === null) return model;
      return {
        ...model,
        draft: edited.text,
        draftAnchor: edited.selection.anchor,
        draftFocus: edited.selection.focus,
      };
    }
    case "agent_draft_edit": {
      const edited = applyTextInputEvent(
        {
          text: model.agentDraft,
          selection: { anchor: model.agentDraftAnchor, focus: model.agentDraftFocus },
          composition: null,
        },
        msg.edit,
        4000,
      );
      if (edited === null) return model;
      return {
        ...model,
        agentDraft: edited.text,
        agentDraftAnchor: edited.selection.anchor,
        agentDraftFocus: edited.selection.focus,
      };
    }
    case "term_edit": {
      const edited = applyTextInputEvent(
        {
          text: model.termDraft,
          selection: { anchor: model.termDraftAnchor, focus: model.termDraftFocus },
          composition: null,
        },
        msg.edit,
        4000,
      );
      if (edited === null) return model;
      return {
        ...model,
        termDraft: edited.text,
        termDraftAnchor: edited.selection.anchor,
        termDraftFocus: edited.selection.focus,
      };
    }
    case "wt_path_edit": {
      const edited = applyTextInputEvent(
        {
          text: model.wtPathDraft,
          selection: { anchor: model.wtPathAnchor, focus: model.wtPathFocus },
          composition: null,
        },
        msg.edit,
        4000,
      );
      if (edited === null) return model;
      return {
        ...model,
        wtPathDraft: edited.text,
        wtPathAnchor: edited.selection.anchor,
        wtPathFocus: edited.selection.focus,
      };
    }
    case "wt_branch_edit": {
      const edited = applyTextInputEvent(
        {
          text: model.wtBranchDraft,
          selection: { anchor: model.wtBranchAnchor, focus: model.wtBranchFocus },
          composition: null,
        },
        msg.edit,
        4000,
      );
      if (edited === null) return model;
      return {
        ...model,
        wtBranchDraft: edited.text,
        wtBranchAnchor: edited.selection.anchor,
        wtBranchFocus: edited.selection.focus,
      };
    }
    case "api_key_provider_edit": {
      const edited = applyTextInputEvent(
        {
          text: model.apiKeyProvider,
          selection: {
            anchor: model.apiKeyProviderAnchor,
            focus: model.apiKeyProviderFocus,
          },
          composition: null,
        },
        msg.edit,
        4000,
      );
      if (edited === null) return model;
      return {
        ...model,
        apiKeyProvider: edited.text,
        apiKeyProviderAnchor: edited.selection.anchor,
        apiKeyProviderFocus: edited.selection.focus,
      };
    }
    case "api_key_value_edit": {
      const edited = applyTextInputEvent(
        {
          text: model.apiKeyValue,
          selection: { anchor: model.apiKeyValueAnchor, focus: model.apiKeyValueFocus },
          composition: null,
        },
        msg.edit,
        4000,
      );
      if (edited === null) return model;
      return {
        ...model,
        apiKeyValue: edited.text,
        apiKeyValueAnchor: edited.selection.anchor,
        apiKeyValueFocus: edited.selection.focus,
      };
    }
    case "send": {
      if (!canSend(model)) {
        if (model.selectedSessionPath.length === 0) {
          return {
            ...model,
            status: "failed",
            statusText: asciiBytes("select a session first"),
          };
        }
        if (trimAsciiSpaces(model.draft).length === 0) {
          return {
            ...model,
            statusText: asciiBytes("type a message first"),
          };
        }
        return {
          ...model,
          statusText: utf8Bytes("busy — wait or cancel"),
        };
      }
      const prompt = model.draft;
      const withUser = appendUserItem(model, prompt);
      return [
        {
          ...withUser,
          status: "running",
          statusText: utf8Bytes("sending…"),
          draft: EMPTY,
          draftAnchor: 0,
          draftFocus: 0,
          runLog: EMPTY,
        },
        Cmd.spawn(
          [
            model.python,
            model.bridge,
            asciiBytes("run-prompt"),
            model.selectedSessionPath,
            model.selectedCwd,
          ],
          {
            key: "run",
            stdin: encodeRunStdin(model.workMode, model.selectedModelFull, prompt),
            line: "run_line",
            exit: "run_exit",
            err: "run_err",
          },
        ),
      ];
    }
    case "cancel_run":
      if (!canCancel(model)) return model;
      return [
        { ...model, statusText: asciiBytes("cancelling") },
        Cmd.cancel("run"),
      ];
    case "new_session": {
      if (model.selectedCwd.length === 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("select a workspace first"),
        };
      }
      const prompt =
        trimAsciiSpaces(model.draft).length > 0
          ? model.draft
          : asciiBytes("hello from pi-native");
      return [
        {
          ...model,
          status: "running",
          statusText: utf8Bytes("starting session…"),
          draft: EMPTY,
          draftAnchor: 0,
          draftFocus: 0,
          runLog: EMPTY,
        },
        Cmd.spawn(
          [model.python, model.bridge, asciiBytes("new-session"), model.selectedCwd],
          {
            key: "run",
            stdin: encodeRunStdin(model.workMode, model.selectedModelFull, prompt),
            line: "run_line",
            exit: "run_exit",
            err: "run_err",
          },
        ),
      ];
    }
    case "reload_diff": {
      if (!canRefreshDiff(model)) {
        return {
          ...model,
          statusText: asciiBytes("select a workspace first"),
        };
      }
      const next = prepDiff(model);
      return [
        next,
        Cmd.spawn([next.python, next.bridge, asciiBytes("git-diff")], {
          key: "diff",
          stdin: next.selectedCwd,
          collect: true,
          exit: "diff_done",
          err: "diff_err",
        }),
      ];
    }
    case "reload_agents": {
      const next = prepAgents(model);
      return [
        next,
        Cmd.spawn([next.python, next.bridge, asciiBytes("list-agents")], {
          key: "agents",
          collect: true,
          exit: "agents_done",
          err: "agents_err",
        }),
      ];
    }
    case "add_worktree": {
      if (!canAddWorktree(model)) {
        return {
          ...model,
          statusText: asciiBytes("fill path and branch"),
        };
      }
      const stdin = joinTab3(model.selectedCwd, model.wtPathDraft, model.wtBranchDraft);
      return [
        {
          ...model,
          status: "loading",
          statusText: utf8Bytes("adding worktree…"),
        },
        Cmd.spawn([model.python, model.bridge, asciiBytes("add-worktree")], {
          key: "module",
          stdin,
          collect: true,
          exit: "module_done",
          err: "module_err",
        }),
      ];
    }
    case "term_start": {
      if (!canStartShell(model)) return model;
      return [
        {
          ...model,
          shellRunning: true,
          termOut: EMPTY,
          statusText: utf8Bytes("starting shell…"),
        },
        Cmd.ptySpawn([asciiBytes("/bin/bash"), asciiBytes("-l")], {
          key: "shell",
          cols: 120,
          rows: 30,
          term: "xterm-256color",
          event: "pty_event",
        }),
      ];
    }
    case "term_stop": {
      if (!canStopShell(model)) return model;
      return [
        { ...model, statusText: asciiBytes("stopping shell") },
        Cmd.ptyKill("shell"),
      ];
    }
    case "term_submit": {
      if (!model.shellRunning) {
        return {
          ...model,
          statusText: asciiBytes("start the shell first"),
        };
      }
      const line = appendByte(model.termDraft, NL);
      return [
        {
          ...model,
          termDraft: EMPTY,
          termDraftAnchor: 0,
          termDraftFocus: 0,
        },
        Cmd.ptyWrite("shell", line),
      ];
    }
    case "start_agent1": {
      if (!canStartAgent1(model)) return model;
      const row = model.agents.find((a) => a.id === model.selectedAgentId);
      if (row === undefined) return model;
      const prompt = model.agentDraft;
      return [
        {
          ...model,
          agent1Running: true,
          agent1Log: EMPTY,
          statusText: utf8Bytes("agent1 running…"),
        },
        Cmd.spawn(
          [
            model.python,
            model.bridge,
            asciiBytes("run-prompt"),
            row.path,
            model.selectedCwd,
          ],
          {
            key: "agent1",
            stdin: prompt,
            line: "agent1_line",
            exit: "agent1_exit",
            err: "agent1_err",
          },
        ),
      ];
    }
    case "start_agent2": {
      if (!canStartAgent2(model)) return model;
      const row = model.agents.find((a) => a.id === model.selectedAgentId);
      if (row === undefined) return model;
      const prompt = model.agentDraft;
      return [
        {
          ...model,
          agent2Running: true,
          agent2Log: EMPTY,
          statusText: utf8Bytes("agent2 running…"),
        },
        Cmd.spawn(
          [
            model.python,
            model.bridge,
            asciiBytes("run-prompt"),
            row.path,
            model.selectedCwd,
          ],
          {
            key: "agent2",
            stdin: prompt,
            line: "agent2_line",
            exit: "agent2_exit",
            err: "agent2_err",
          },
        ),
      ];
    }
    case "save_api_key": {
      if (!canSaveApiKey(model)) {
        return {
          ...model,
          statusText: asciiBytes("fill provider and key"),
        };
      }
      const stdin = joinTab(model.apiKeyProvider, model.apiKeyValue);
      return [
        {
          ...model,
          status: "loading",
          statusText: utf8Bytes("saving api key…"),
          apiKeyValue: EMPTY,
          apiKeyValueAnchor: 0,
          apiKeyValueFocus: 0,
        },
        Cmd.spawn([model.python, model.bridge, asciiBytes("set-api-key")], {
          key: "module",
          stdin,
          collect: true,
          exit: "module_done",
          err: "module_err",
        }),
      ];
    }
    case "settings_theme":
      return { ...model, settingsTab: "theme", statusText: asciiBytes("theme") };
    case "settings_plugins": {
      const next = {
        ...model,
        settingsTab: "plugins" as SettingsTab,
        statusText: asciiBytes("plugins"),
      };
      return [
        next,
        Cmd.spawn([next.python, next.bridge, asciiBytes("list-plugins")], {
          key: "plugins",
          collect: true,
          exit: "plugins_done",
          err: "plugins_err",
        }),
      ];
    }
    case "settings_account": {
      const next = {
        ...model,
        settingsTab: "account" as SettingsTab,
        statusText: asciiBytes("account"),
      };
      return [
        next,
        Cmd.spawn([next.python, next.bridge, asciiBytes("list-auth")], {
          key: "auth",
          collect: true,
          exit: "auth_done",
          err: "auth_err",
        }),
      ];
    }
    case "theme_light":
      return {
        ...model,
        themeScheme: "light",
        statusText: asciiBytes("theme: light"),
      };
    case "theme_dark":
      return {
        ...model,
        themeScheme: "dark",
        statusText: asciiBytes("theme: dark"),
      };
    case "theme_system":
      return {
        ...model,
        themeScheme: "system",
        statusText: asciiBytes("theme: system"),
      };
    case "palette_pi_web":
      return { ...model, chatPalette: "pi_web", statusText: asciiBytes("palette: pi web") };
    case "palette_pi_dark":
      return { ...model, chatPalette: "pi_dark", statusText: asciiBytes("palette: pi dark") };
    case "palette_pi_cyan":
      return { ...model, chatPalette: "pi_cyan", statusText: asciiBytes("palette: pi cyan") };
    case "palette_pi_accent":
      return { ...model, chatPalette: "pi_accent", statusText: asciiBytes("palette: pi accent") };
    case "palette_pi_violet":
      return { ...model, chatPalette: "pi_violet", statusText: asciiBytes("palette: pi violet") };
    case "palette_pi_light":
      return { ...model, chatPalette: "pi_light", statusText: asciiBytes("palette: pi light") };
    case "chrome_dim_none":
      return { ...model, chromeDim: 0, statusText: asciiBytes("dim: none") };
    case "chrome_dim_light":
      return { ...model, chromeDim: 1, statusText: asciiBytes("dim: light") };
    case "chrome_dim_heavy":
      return { ...model, chromeDim: 2, statusText: asciiBytes("dim: heavy") };
    case "wallpaper_path_edit": {
      const edited = applyTextInputEvent(
        {
          text: model.wallpaperPath,
          selection: { anchor: model.wallpaperPathAnchor, focus: model.wallpaperPathFocus },
          composition: null,
        },
        msg.edit,
        4000,
      );
      if (edited === null) return model;
      return {
        ...model,
        wallpaperPath: edited.text,
        wallpaperPathAnchor: edited.selection.anchor,
        wallpaperPathFocus: edited.selection.focus,
      };
    }
    case "mode_plan":
      return { ...model, workMode: "plan", statusText: asciiBytes("mode: plan") };
    case "mode_ask":
      return { ...model, workMode: "ask", statusText: asciiBytes("mode: ask") };
    case "mode_everything":
      return { ...model, workMode: "everything", statusText: asciiBytes("mode: everything") };
    case "select_model": {
      const row = model.models.find((m) => m.id === msg.id);
      if (row === undefined) return model;
      return {
        ...model,
        selectedModelId: row.id,
        selectedModelFull: row.fullId,
        statusText: row.fullId,
      };
    }
    case "check_update":
      return [
        { ...model, statusText: utf8Bytes("checking for updates…") },
        Cmd.spawn([model.python, model.bridge, asciiBytes("check-update")], {
          key: "update",
          stdin: model.appVersion,
          collect: true,
          exit: "update_done",
          err: "update_err",
        }),
      ];
    case "relaunch_app": {
      if (!canRelaunch(model)) return model;
      return [
        { ...model, statusText: utf8Bytes("closing for update…") },
        Cmd.batch([
          Cmd.showNotification({
            id: asciiBytes("pi-native-relaunch"),
            title: asciiBytes("pi-native"),
            body: utf8Bytes("Closing — relaunch after installing the update"),
          }),
          Cmd.quitApp(),
        ]),
      ];
    }
    case "composer_dragged": {
      if (msg.phase !== 0) return model;
      const clamped = Math.max(COMPOSER_MIN_HEIGHT, Math.min(COMPOSER_MAX_HEIGHT, msg.viewHeight - msg.y));
      return { ...model, composerHeight: Math.trunc(clamped) };
    }
    case "select_plugin":
      return { ...model, selectedPluginId: msg.id };
    case "toggle_selected_plugin": {
      if (!canTogglePlugin(model)) {
        return {
          ...model,
          statusText: asciiBytes("select a package plugin"),
        };
      }
      const row = model.plugins.find((p) => p.id === model.selectedPluginId);
      if (row === undefined) return model;
      return [
        {
          ...model,
          status: "loading",
          statusText: utf8Bytes("toggling package…"),
        },
        Cmd.spawn([model.python, model.bridge, asciiBytes("toggle-package")], {
          key: "module",
          stdin: row.name,
          collect: true,
          exit: "module_done",
          err: "module_err",
        }),
      ];
    }
    case "reload_plugins":
      return [
        { ...model, statusText: asciiBytes("reloading plugins") },
        Cmd.spawn([model.python, model.bridge, asciiBytes("list-plugins")], {
          key: "plugins",
          collect: true,
          exit: "plugins_done",
          err: "plugins_err",
        }),
      ];
    case "select_auth":
      return { ...model, selectedAuthId: msg.id };
    case "logout_selected": {
      if (!canLogout(model)) {
        return { ...model, statusText: asciiBytes("select a provider") };
      }
      const row = model.authRows.find((a) => a.id === model.selectedAuthId);
      if (row === undefined) return model;
      return [
        {
          ...model,
          status: "loading",
          statusText: utf8Bytes("logging out…"),
        },
        Cmd.spawn([model.python, model.bridge, asciiBytes("logout-provider")], {
          key: "module",
          stdin: row.provider,
          collect: true,
          exit: "module_done",
          err: "module_err",
        }),
      ];
    }
    case "reload_auth":
      return [
        { ...model, statusText: asciiBytes("reloading account") },
        Cmd.spawn([model.python, model.bridge, asciiBytes("list-auth")], {
          key: "auth",
          collect: true,
          exit: "auth_done",
          err: "auth_err",
        }),
      ];
    case "catalog_done": {
      if (msg.code !== 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("workspace list failed"),
        };
      }
      const raw = parseWorkspaces(msg.body);
      const rows: Workspace[] = [];
      let nextId = model.nextWorkspaceId;
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        rows.push({
          id: nextId,
          dirname: r.dirname,
          display: r.display,
          cwd: r.cwd,
          countLabel: r.countLabel,
        });
        if (nextId < 1000000) nextId = nextId + 1;
      }
      if (rows.length === 0) {
        return {
          ...model,
          status: "idle",
          statusText: asciiBytes("0 workspaces"),
          workspaces: rows,
          nextWorkspaceId: nextId,
        };
      }
      const first = rows[0];
      const next = prepWorktrees(
        prepSessions(
          {
            ...model,
            status: "idle",
            statusText: utf8Bytes(`${rows.length} workspaces`),
            workspaces: rows,
            nextWorkspaceId: nextId,
            selectedWorkspaceId: first.id,
            selectedCwd: first.cwd,
          },
          first.dirname,
        ),
      );
      return [
        next,
        Cmd.batch([
          Cmd.spawn(
            [next.python, next.bridge, asciiBytes("list-sessions"), first.dirname],
            {
              key: "sessions",
              collect: true,
              exit: "sessions_done",
              err: "sessions_err",
            },
          ),
          Cmd.spawn(
            [next.python, next.bridge, asciiBytes("list-worktrees")],
            {
              key: "worktrees",
              stdin: next.selectedCwd,
              collect: true,
              exit: "worktrees_done",
              err: "worktrees_err",
            },
          ),
        ]),
      ];
    }
    case "catalog_err":
      return {
        ...model,
        status: "failed",
        statusText: msg.reason,
      };
    case "sessions_done": {
      if (msg.code !== 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("session list failed"),
        };
      }
      const raw = parseSessions(msg.body);
      const rows: SessionRow[] = [];
      let nextId = model.nextSessionId;
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        rows.push({
          id: nextId,
          sessionId: r.sessionId,
          path: r.path,
          stamp: r.stamp,
          preview: r.preview,
        });
        if (nextId < 1000000) nextId = nextId + 1;
      }
      if (rows.length === 0) {
        return {
          ...model,
          status: "idle",
          statusText: utf8Bytes("0 sessions — New to start"),
          sessions: rows,
          nextSessionId: nextId,
        };
      }
      const first = rows[0];
      const next = prepTimeline(
        {
          ...model,
          status: "idle",
          statusText: utf8Bytes(`${rows.length} sessions`),
          sessions: rows,
          nextSessionId: nextId,
          selectedSessionId: first.id,
        },
        first.path,
      );
      return [
        next,
        Cmd.spawn(
          [
            next.python,
            next.bridge,
            asciiBytes("dump-timeline"),
            first.path,
            asciiBytes("80"),
          ],
          {
            key: "timeline",
            collect: true,
            exit: "timeline_done",
            err: "timeline_err",
          },
        ),
      ];
    }
    case "sessions_err":
      return {
        ...model,
        status: "failed",
        statusText: msg.reason,
      };
    case "worktrees_done": {
      if (msg.code !== 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("worktree list failed"),
        };
      }
      const raw = parseWorktrees(msg.body);
      const rows: WorktreeRow[] = [];
      let nextId = model.nextWorktreeId;
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        rows.push({
          id: nextId,
          path: r.path,
          head: r.head,
          branch: r.branch,
        });
        if (nextId < 1000000) nextId = nextId + 1;
      }
      return {
        ...model,
        status: "idle",
        statusText: utf8Bytes(`${rows.length} worktrees`),
        worktrees: rows,
        nextWorktreeId: nextId,
        selectedWorktreeId: rows.length > 0 ? rows[0].id : -1,
      };
    }
    case "worktrees_err":
      return {
        ...model,
        status: "failed",
        statusText: msg.reason,
      };
    case "timeline_done": {
      if (msg.code !== 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("timeline failed"),
        };
      }
      const raw = parseTimeline(msg.body);
      const items: TimelineItem[] = [];
      let nextId = model.nextItemId;
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        const flags = itemFlags(r.kind);
        items.push({
          id: nextId,
          kind: r.kind,
          label: r.label,
          body: r.body,
          isUser: flags.isUser,
          isAssistant: flags.isAssistant,
          isTool: flags.isTool,
          isMeta: flags.isMeta,
        });
        if (nextId < 1000000) nextId = nextId + 1;
      }
      return {
        ...model,
        status: "idle",
        statusText: utf8Bytes(`${items.length} messages`),
        items,
        nextItemId: nextId,
      };
    }
    case "timeline_err":
      return {
        ...model,
        status: "failed",
        statusText: msg.reason,
      };
    case "diff_done": {
      if (msg.code !== 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("diff failed"),
        };
      }
      const raw = parseDiff(msg.body);
      const rows: DiffFile[] = [];
      let nextId = model.nextDiffId;
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        rows.push({
          id: nextId,
          path: r.path,
          source: r.source,
          addedSpec: r.addedSpec,
          removedSpec: r.removedSpec,
        });
        if (nextId < 1000000) nextId = nextId + 1;
      }
      return {
        ...model,
        status: "idle",
        statusText:
          rows.length === 0 ? asciiBytes("clean working tree") : utf8Bytes(`${rows.length} files`),
        diffFiles: rows,
        nextDiffId: nextId,
        selectedDiffFileId: rows.length > 0 ? rows[0].id : -1,
      };
    }
    case "diff_err":
      return {
        ...model,
        status: "failed",
        statusText: msg.reason,
      };
    case "agents_done": {
      if (msg.code !== 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("agent list failed"),
        };
      }
      const raw = parseAgents(msg.body);
      const rows: AgentRow[] = [];
      let nextId = model.nextAgentId;
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        rows.push({
          id: nextId,
          sid: r.sid,
          path: r.path,
          display: r.display,
          preview: r.preview,
        });
        if (nextId < 1000000) nextId = nextId + 1;
      }
      return {
        ...model,
        status: "idle",
        statusText: utf8Bytes(`${rows.length} agents`),
        agents: rows,
        nextAgentId: nextId,
        selectedAgentId: rows.length > 0 ? rows[0].id : -1,
      };
    }
    case "agents_err":
      return {
        ...model,
        status: "failed",
        statusText: msg.reason,
      };
    case "plugins_done": {
      if (msg.code !== 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("plugin list failed"),
        };
      }
      const raw = parsePlugins(msg.body);
      const rows: PluginRow[] = [];
      let nextId = model.nextPluginId;
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        rows.push({
          id: nextId,
          name: r.name,
          kind: r.kind,
          state: r.state,
        });
        if (nextId < 1000000) nextId = nextId + 1;
      }
      return {
        ...model,
        status: "idle",
        statusText: utf8Bytes(`${rows.length} plugins`),
        plugins: rows,
        nextPluginId: nextId,
        selectedPluginId: rows.length > 0 ? rows[0].id : -1,
      };
    }
    case "plugins_err":
      return {
        ...model,
        status: "failed",
        statusText: msg.reason,
      };
    case "auth_done": {
      if (msg.code !== 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("account list failed"),
        };
      }
      const raw = parseAuth(msg.body);
      const rows: AuthRow[] = [];
      let nextId = model.nextAuthId;
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        rows.push({
          id: nextId,
          provider: r.provider,
          credType: r.credType,
          expires: r.expires,
        });
        if (nextId < 1000000) nextId = nextId + 1;
      }
      return {
        ...model,
        status: "idle",
        statusText:
          rows.length === 0 ? asciiBytes("not logged in") : utf8Bytes(`${rows.length} providers`),
        authRows: rows,
        nextAuthId: nextId,
        selectedAuthId: rows.length > 0 ? rows[0].id : -1,
      };
    }
    case "auth_err":
      return {
        ...model,
        status: "failed",
        statusText: msg.reason,
      };
    case "models_done": {
      if (msg.code !== 0) return model;
      const raw = parseModelRows(msg.body);
      const rows: ModelRow[] = [];
      let nextId = model.nextModelId;
      let selId = model.selectedModelId;
      let selFull = model.selectedModelFull;
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i];
        const row: ModelRow = { id: nextId, fullId: r.fullId, provider: r.provider, selected: r.selected };
        rows.push(row);
        if (r.selected && selId < 0) {
          selId = row.id;
          selFull = row.fullId;
        }
        if (nextId < 1000000) nextId = nextId + 1;
      }
      return {
        ...model,
        models: rows,
        nextModelId: nextId,
        selectedModelId: selId,
        selectedModelFull: selFull,
      };
    }
    case "models_err":
      return model;
    case "update_done": {
      if (msg.code !== 0) {
        return { ...model, statusText: asciiBytes("update check failed") };
      }
      const lines = splitLines(msg.body);
      if (lines.length === 0) {
        return { ...model, statusText: asciiBytes("update check: no response") };
      }
      const cols = splitTabs(lines[0]);
      if (
        cols.length < 6 ||
        !fieldEq(cols[0], asciiBytes("OK")) ||
        !fieldEq(cols[1], asciiBytes("update"))
      ) {
        return { ...model, statusText: asciiBytes("update check: bad response") };
      }
      const newer = fieldEq(cols[2], asciiBytes("1"));
      const tag = cols[3];
      if (!newer) {
        return [
          { ...model, statusText: utf8Bytes("pi-native is up to date") },
          Cmd.showNotification({
            id: asciiBytes("pi-native-update"),
            title: asciiBytes("pi-native"),
            body: asciiBytes("You're up to date"),
          }),
        ];
      }
      return [
        {
          ...model,
          updateReady: true,
          statusText: appendBytes(utf8Bytes("update available: v"), tag),
        },
        Cmd.batch([
          Cmd.openExternalUrl(RELEASES_URL),
          Cmd.showNotification({
            id: asciiBytes("pi-native-update"),
            title: asciiBytes("pi-native update available"),
            body: utf8Bytes("Update page opened — reinstall then relaunch"),
          }),
        ]),
      ];
    }
    case "update_err":
      return { ...model, statusText: msg.reason };
    case "module_done": {
      if (msg.code !== 0) {
        return {
          ...model,
          status: "failed",
          statusText: asciiBytes("action failed"),
        };
      }
      if (model.mainTab === "settings" && model.settingsTab === "plugins") {
        return [
          { ...model, status: "idle", statusText: asciiBytes("package updated") },
          Cmd.spawn([model.python, model.bridge, asciiBytes("list-plugins")], {
            key: "plugins",
            collect: true,
            exit: "plugins_done",
            err: "plugins_err",
          }),
        ];
      }
      if (model.mainTab === "settings" && model.settingsTab === "account") {
        return [
          { ...model, status: "idle", statusText: asciiBytes("account updated") },
          Cmd.spawn([model.python, model.bridge, asciiBytes("list-auth")], {
            key: "auth",
            collect: true,
            exit: "auth_done",
            err: "auth_err",
          }),
        ];
      }
      if (trimAsciiSpaces(model.wtPathDraft).length > 0) {
        const next = prepWorktrees({
          ...model,
          status: "idle",
          statusText: asciiBytes("worktree added"),
          wtPathDraft: EMPTY,
          wtPathAnchor: 0,
          wtPathFocus: 0,
          wtBranchDraft: EMPTY,
          wtBranchAnchor: 0,
          wtBranchFocus: 0,
        });
        return [
          next,
          Cmd.spawn(
            [next.python, next.bridge, asciiBytes("list-worktrees")],
            {
              key: "worktrees",
              stdin: next.selectedCwd,
              collect: true,
              exit: "worktrees_done",
              err: "worktrees_err",
            },
          ),
        ];
      }
      return { ...model, status: "idle", statusText: asciiBytes("done") };
    }
    case "module_err":
      return {
        ...model,
        status: "failed",
        statusText: msg.reason,
      };
    case "run_line":
      return {
        ...model,
        runLog: msg.line,
        statusText: statusFromRunLine(msg.line),
      };
    case "run_exit": {
      const ok = msg.code === 0;
      if (ok && model.selectedSessionPath.length > 0) {
        const path = model.selectedSessionPath;
        const next = prepTimeline(
          {
            ...model,
            status: "idle",
            statusText: asciiBytes("run finished"),
          },
          path,
        );
        return [
          next,
          Cmd.batch([
            Cmd.showNotification({
              id: asciiBytes("pi-run"),
              title: asciiBytes("pi-native"),
              body: asciiBytes("Agent run finished"),
            }),
            Cmd.spawn(
              [
                next.python,
                next.bridge,
                asciiBytes("dump-timeline"),
                path,
                asciiBytes("80"),
              ],
              {
                key: "timeline",
                collect: true,
                exit: "timeline_done",
                err: "timeline_err",
              },
            ),
          ]),
        ];
      }
      if (ok && model.selectedDirname.length > 0) {
        const dirname = model.selectedDirname;
        const next = prepSessions(
          {
            ...model,
            status: "idle",
            statusText: asciiBytes("run finished"),
          },
          dirname,
        );
        return [
          next,
          Cmd.batch([
            Cmd.showNotification({
              id: asciiBytes("pi-run"),
              title: asciiBytes("pi-native"),
              body: asciiBytes("Agent run finished"),
            }),
            Cmd.spawn(
              [next.python, next.bridge, asciiBytes("list-sessions"), dirname],
              {
                key: "sessions",
                collect: true,
                exit: "sessions_done",
                err: "sessions_err",
              },
            ),
          ]),
        ];
      }
      return [
        {
          ...model,
          status: ok ? "idle" : "failed",
          statusText: ok ? asciiBytes("run finished") : utf8Bytes("run failed — check pi auth/PATH"),
        },
        Cmd.showNotification({
          id: asciiBytes("pi-run"),
          title: asciiBytes("pi-native"),
          body: ok ? asciiBytes("Agent run finished") : asciiBytes("Agent run failed"),
        }),
      ];
    }
    case "run_err":
      return {
        ...model,
        status: "failed",
        statusText: msg.reason,
      };
    case "agent1_line":
      return {
        ...model,
        agent1Log: msg.line,
        statusText: statusFromRunLine(msg.line),
      };
    case "agent1_exit":
      return {
        ...model,
        agent1Running: false,
        status: msg.code === 0 ? "idle" : "failed",
        statusText: msg.code === 0 ? asciiBytes("agent1 finished") : asciiBytes("agent1 failed"),
      };
    case "agent1_err":
      return {
        ...model,
        agent1Running: false,
        status: "failed",
        statusText: msg.reason,
      };
    case "agent2_line":
      return {
        ...model,
        agent2Log: msg.line,
        statusText: statusFromRunLine(msg.line),
      };
    case "agent2_exit":
      return {
        ...model,
        agent2Running: false,
        status: msg.code === 0 ? "idle" : "failed",
        statusText: msg.code === 0 ? asciiBytes("agent2 finished") : asciiBytes("agent2 failed"),
      };
    case "agent2_err":
      return {
        ...model,
        agent2Running: false,
        status: "failed",
        statusText: msg.reason,
      };
    case "pty_event": {
      if (msg.state === "output") {
        return {
          ...model,
          termOut: appendBytes(model.termOut, msg.bytes),
          statusText: shellStatus({ ...model, shellRunning: true }),
        };
      }
      return {
        ...model,
        shellRunning: false,
        statusText: asciiBytes("shell exited"),
      };
    }
  }
}

export function subscriptions(_model: Model): Sub<Msg> {
  return Sub.none;
}
