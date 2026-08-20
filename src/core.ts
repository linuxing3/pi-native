// Pi Native — Codex-style desktop shell around the `pi` CLI.
// Sessions live in ~/.pi/agent/sessions; this core never embeds the Node SDK.

import { Cmd, Sub, asciiBytes, utf8Bytes } from "@native-sdk/core";
import {
  type TextInputEvent,
  applyTextInputEvent,
  trimAsciiSpaces,
} from "@native-sdk/core/text";

export type Status = "idle" | "loading" | "running" | "failed";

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

export type ItemKind = "user" | "assistant" | "tool" | "meta" | "system";

export interface TimelineItem {
  readonly id: number;
  readonly kind: ItemKind;
  readonly label: Uint8Array;
  readonly body: Uint8Array;
}

export interface Model {
  readonly home: Uint8Array;
  readonly root: Uint8Array;
  readonly bridge: Uint8Array;
  readonly python: Uint8Array;
  readonly status: Status;
  readonly statusText: Uint8Array;
  readonly workspaces: readonly Workspace[];
  readonly sessions: readonly SessionRow[];
  readonly items: readonly TimelineItem[];
  readonly selectedWorkspaceId: number;
  readonly selectedSessionId: number;
  readonly selectedDirname: Uint8Array;
  readonly selectedCwd: Uint8Array;
  readonly selectedSessionPath: Uint8Array;
  readonly draft: Uint8Array;
  readonly draftAnchor: number;
  readonly draftFocus: number;
  readonly nextWorkspaceId: number;
  readonly nextSessionId: number;
  readonly nextItemId: number;
  readonly runLog: Uint8Array;
}

export type Msg =
  | { readonly kind: "env_home"; readonly value: Uint8Array }
  | { readonly kind: "env_root"; readonly value: Uint8Array }
  | { readonly kind: "refresh" }
  | { readonly kind: "select_workspace"; readonly id: number }
  | { readonly kind: "select_session"; readonly id: number }
  | { readonly kind: "draft_edit"; readonly edit: TextInputEvent }
  | { readonly kind: "send" }
  | { readonly kind: "cancel_run" }
  | { readonly kind: "new_session" }
  | { readonly kind: "catalog_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "catalog_err"; readonly reason: Uint8Array }
  | { readonly kind: "sessions_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "sessions_err"; readonly reason: Uint8Array }
  | { readonly kind: "timeline_done"; readonly code: number; readonly body: Uint8Array }
  | { readonly kind: "timeline_err"; readonly reason: Uint8Array }
  | { readonly kind: "run_line"; readonly line: Uint8Array }
  | { readonly kind: "run_exit"; readonly code: number }
  | { readonly kind: "run_err"; readonly reason: Uint8Array };

export const viewUnbound = [
  "env_home",
  "env_root",
  "catalog_done",
  "catalog_err",
  "sessions_done",
  "sessions_err",
  "timeline_done",
  "timeline_err",
  "run_line",
  "run_exit",
  "run_err",
  "nextWorkspaceId",
  "nextSessionId",
  "nextItemId",
  "home",
  "root",
  "bridge",
  "python",
  "runLog",
  "selectedDirname",
  "selectedCwd",
  "selectedSessionPath",
  "draftAnchor",
  "draftFocus",
] as const;

export const envMsgs = [
  { env: "HOME", msg: "env_home" },
  { env: "PI_NATIVE_ROOT", msg: "env_root" },
] as const;

const EMPTY = asciiBytes("");
const PYTHON = asciiBytes("python3");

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

export function initialModel(): Model {
  return {
    home: EMPTY,
    root: EMPTY,
    bridge: EMPTY,
    python: PYTHON,
    status: "idle",
    statusText: asciiBytes("set PI_NATIVE_ROOT and open a workspace"),
    workspaces: [],
    sessions: [],
    items: [],
    selectedWorkspaceId: -1,
    selectedSessionId: -1,
    selectedDirname: EMPTY,
    selectedCwd: EMPTY,
    selectedSessionPath: EMPTY,
    draft: EMPTY,
    draftAnchor: 0,
    draftFocus: 0,
    nextWorkspaceId: 1,
    nextSessionId: 1,
    nextItemId: 1,
    runLog: EMPTY,
  };
}

function splitLines(body: Uint8Array): Uint8Array[] {
  const lines: Uint8Array[] = [];
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    if (body[i] === 10) {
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
    if (line[i] === 9) {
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

interface TimelineRaw {
  readonly kind: ItemKind;
  readonly label: Uint8Array;
  readonly body: Uint8Array;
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

function itemKindFrom(role: Uint8Array): ItemKind {
  if (fieldEq(role, asciiBytes("user"))) return "user";
  if (fieldEq(role, asciiBytes("assistant"))) return "assistant";
  if (fieldEq(role, asciiBytes("tool"))) return "tool";
  if (fieldEq(role, asciiBytes("meta"))) return "meta";
  return "system";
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
      body: cols[3],
    });
  }
  return items;
}

function prepWorkspaces(model: Model): Model {
  return {
    ...model,
    status: "loading",
    statusText: asciiBytes("loading workspaces"),
    workspaces: [],
    sessions: [],
    items: [],
    selectedWorkspaceId: -1,
    selectedSessionId: -1,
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
        Cmd.spawn([next.python, next.bridge, asciiBytes("list-workspaces")], {
          key: "catalog",
          collect: true,
          exit: "catalog_done",
          err: "catalog_err",
        }),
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
        Cmd.spawn([next.python, next.bridge, asciiBytes("list-workspaces")], {
          key: "catalog",
          collect: true,
          exit: "catalog_done",
          err: "catalog_err",
        }),
      ];
    }
    case "select_workspace": {
      const ws = model.workspaces.find((w) => w.id === msg.id);
      if (ws === undefined) return model;
      const next = prepSessions(
        {
          ...model,
          selectedWorkspaceId: ws.id,
          selectedCwd: ws.cwd,
        },
        ws.dirname,
      );
      return [
        next,
        Cmd.spawn(
          [next.python, next.bridge, asciiBytes("list-sessions"), ws.dirname],
          {
            key: "sessions",
            collect: true,
            exit: "sessions_done",
            err: "sessions_err",
          },
        ),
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
    case "send": {
      if (!canSend(model)) return model;
      return [
        {
          ...model,
          status: "running",
          statusText: asciiBytes("pi running"),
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
            stdin: model.draft,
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
          statusText: asciiBytes("starting session"),
          runLog: EMPTY,
        },
        Cmd.spawn(
          [model.python, model.bridge, asciiBytes("new-session"), model.selectedCwd],
          {
            key: "run",
            stdin: prompt,
            line: "run_line",
            exit: "run_exit",
            err: "run_err",
          },
        ),
      ];
    }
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
      const next = prepSessions(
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
      );
      return [
        next,
        Cmd.spawn(
          [next.python, next.bridge, asciiBytes("list-sessions"), first.dirname],
          {
            key: "sessions",
            collect: true,
            exit: "sessions_done",
            err: "sessions_err",
          },
        ),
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
          statusText: asciiBytes("0 sessions"),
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
        items.push({
          id: nextId,
          kind: r.kind,
          label: r.label,
          body: r.body,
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
    case "run_line":
      return {
        ...model,
        runLog: msg.line,
        statusText: msg.line.length > 0 ? msg.line : model.statusText,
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
            draft: EMPTY,
            draftAnchor: 0,
            draftFocus: 0,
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
            draft: EMPTY,
            draftAnchor: 0,
            draftFocus: 0,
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
          statusText: ok ? asciiBytes("run finished") : asciiBytes("run failed"),
          draft: ok ? EMPTY : model.draft,
          draftAnchor: ok ? 0 : model.draftAnchor,
          draftFocus: ok ? 0 : model.draftFocus,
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
  }
}

export function subscriptions(_model: Model): Sub<Msg> {
  return Sub.none;
}
