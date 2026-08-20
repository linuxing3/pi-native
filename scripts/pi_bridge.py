#!/usr/bin/env python3
"""Emit a simple line protocol for the Native SDK pi client core.

Lines use ASCII unit separator (0x1f) between fields. Text fields replace
newlines and unit separators with spaces so each record is one line.

Commands:
  list-workspaces
  list-sessions <workspace_dir_name>
  dump-timeline <session.jsonl> [max_items]
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

SEP = "\t"
MAX_PREVIEW = 160
MAX_TEXT = 4000


def sessions_root() -> Path:
    home = Path(os.environ.get("HOME", str(Path.home())))
    return home / ".pi" / "agent" / "sessions"


def clean(text: str, limit: int = MAX_TEXT) -> str:
    out = (
        text.replace("\r", " ")
        .replace("\n", " ")
        .replace("\t", " ")
        .strip()
    )
    if len(out) > limit:
        return out[: limit - 1] + "…"
    return out


def decode_workspace_name(name: str) -> str:
    # pi encodes "/a/b/c" as "--a-b-c--" (slashes become single dashes
    # between empty segments marked by leading/trailing --).
    if name.startswith("--") and name.endswith("--") and len(name) > 4:
        inner = name[2:-2]
        return "/" + inner.replace("-", "/")
    return name


def workspace_display(cwd: str) -> str:
    if not cwd:
        return "(unknown)"
    return Path(cwd).name or cwd


def emit(*fields: str) -> None:
    print(SEP.join(fields), flush=True)


def list_workspaces() -> int:
    root = sessions_root()
    if not root.is_dir():
        emit("ERR", "sessions_missing", str(root))
        return 1
    rows: list[tuple[str, str, str, int]] = []
    for entry in sorted(root.iterdir(), key=lambda p: p.name.casefold()):
        if not entry.is_dir():
            continue
        files = list(entry.glob("*.jsonl"))
        if not files:
            continue
        cwd = decode_workspace_name(entry.name)
        # Prefer cwd from newest session header when present.
        newest = max(files, key=lambda p: p.stat().st_mtime)
        try:
            with newest.open("r", encoding="utf-8") as handle:
                first = handle.readline()
            header = json.loads(first)
            if isinstance(header, dict) and header.get("type") == "session":
                cwd = str(header.get("cwd") or cwd)
        except (OSError, json.JSONDecodeError, UnicodeError):
            pass
        rows.append((entry.name, workspace_display(cwd), cwd, len(files)))
    emit("OK", "workspaces", str(len(rows)))
    for dirname, display, cwd, count in rows:
        emit("W", dirname, display, cwd, str(count))
    return 0


def session_preview(path: Path) -> str:
    try:
        with path.open("r", encoding="utf-8") as handle:
            for line in handle:
                try:
                    event = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if event.get("type") != "message":
                    continue
                message = event.get("message") or {}
                if message.get("role") != "user":
                    continue
                text = extract_text(message.get("content"))
                if text:
                    return clean(text, MAX_PREVIEW)
    except OSError:
        return ""
    return ""


def extract_text(content) -> str:
    if isinstance(content, str):
        return content
    if not isinstance(content, list):
        return ""
    parts: list[str] = []
    for part in content:
        if not isinstance(part, dict):
            continue
        kind = part.get("type")
        if kind == "text" and isinstance(part.get("text"), str):
            parts.append(part["text"])
        elif kind == "thinking" and isinstance(part.get("thinking"), str):
            # skip thinking in previews
            continue
    return " ".join(parts)


def list_sessions(dirname: str) -> int:
    root = sessions_root() / dirname
    if not root.is_dir():
        emit("ERR", "workspace_missing", dirname)
        return 1
    files = sorted(root.glob("*.jsonl"), key=lambda p: p.stat().st_mtime, reverse=True)
    emit("OK", "sessions", str(len(files)))
    for path in files[:200]:
        stem = path.stem
        session_id = stem
        if "_" in stem:
            # timestamp_uuid
            session_id = stem.split("_", 1)[-1]
        stamp = ""
        if "_" in stem:
            stamp = stem.split("_", 1)[0]
        preview = session_preview(path)
        emit("S", session_id, str(path), stamp, preview or "(empty)")
    return 0


def dump_timeline(path_str: str, max_items: int = 80) -> int:
    path = Path(path_str)
    if not path.is_file():
        emit("ERR", "session_missing", path_str)
        return 1
    items: list[tuple[str, str, str]] = []
    try:
        with path.open("r", encoding="utf-8") as handle:
            for line in handle:
                try:
                    event = json.loads(line)
                except json.JSONDecodeError:
                    continue
                etype = event.get("type")
                if etype == "session":
                    emit(
                        "H",
                        str(event.get("id") or ""),
                        str(event.get("cwd") or ""),
                        str(event.get("timestamp") or ""),
                    )
                    continue
                if etype == "model_change":
                    items.append(
                        (
                            "meta",
                            "model",
                            clean(f"{event.get('provider')}/{event.get('modelId')}", MAX_PREVIEW),
                        )
                    )
                    continue
                if etype == "thinking_level_change":
                    items.append(
                        ("meta", "thinking", clean(str(event.get("thinkingLevel") or ""), MAX_PREVIEW))
                    )
                    continue
                if etype != "message":
                    continue
                message = event.get("message") or {}
                role = str(message.get("role") or "unknown")
                content = message.get("content")
                if role == "toolResult":
                    tool = str(message.get("toolName") or "tool")
                    text = extract_text(content)
                    items.append(("tool", tool, clean(text or "(result)", MAX_PREVIEW)))
                    continue
                if isinstance(content, list):
                    for part in content:
                        if not isinstance(part, dict):
                            continue
                        kind = part.get("type")
                        if kind == "toolCall":
                            name = str(part.get("name") or "tool")
                            args = part.get("arguments")
                            preview = ""
                            if isinstance(args, dict):
                                preview = str(args.get("command") or args.get("path") or args)[
                                    :MAX_PREVIEW
                                ]
                            elif isinstance(args, str):
                                preview = args[:MAX_PREVIEW]
                            items.append(("tool", name, clean(preview or "(call)", MAX_PREVIEW)))
                        elif kind == "text" and isinstance(part.get("text"), str):
                            items.append((role, "text", clean(part["text"], MAX_TEXT)))
                else:
                    text = extract_text(content)
                    if text:
                        items.append((role, "text", clean(text, MAX_TEXT)))
    except OSError as error:
        emit("ERR", "io_failed", str(error))
        return 1

    # Keep the newest N items for the UI.
    if len(items) > max_items:
        items = items[-max_items:]
    emit("OK", "timeline", str(len(items)))
    for kind, name, text in items:
        emit("M", kind, name, text)
    return 0


def find_pi_bin() -> str:
    home = Path(os.environ.get("HOME", str(Path.home())))
    candidates = [
        home / ".local" / "bin" / "pi",
        Path("/home/Designers/.local/bin/pi"),
    ]
    path_env = os.environ.get("PATH", "")
    for entry in path_env.split(":"):
        if not entry:
            continue
        candidate = Path(entry) / "pi"
        candidates.append(candidate)
    for candidate in candidates:
        if candidate.is_file() and os.access(candidate, os.X_OK):
            return str(candidate)
    return "pi"


def run_prompt(session_path: str, cwd: str) -> int:
    prompt = sys.stdin.read()
    if not prompt.strip():
        emit("ERR", "empty_prompt")
        return 2
    pi_bin = find_pi_bin()
    # Keep one argv message; pi -p exits after the turn.
    cmd = [pi_bin, "-p", "--session", session_path, prompt]
    emit("OK", "spawn", pi_bin, session_path)
    try:
        proc = subprocess.run(
            cmd,
            cwd=cwd if cwd else None,
            text=True,
            capture_output=True,
            env=os.environ.copy(),
        )
    except OSError as error:
        emit("ERR", "spawn_failed", str(error))
        return 1
    for line in (proc.stdout or "").splitlines():
        emit("OUT", clean(line, MAX_TEXT))
    for line in (proc.stderr or "").splitlines():
        emit("ERRLINE", clean(line, MAX_PREVIEW))
    emit("EXIT", str(proc.returncode))
    return 0 if proc.returncode == 0 else 1


def new_session(cwd: str, prompt: str) -> int:
    pi_bin = find_pi_bin()
    cmd = [pi_bin, "-p", "--name", "pi-native", prompt]
    emit("OK", "spawn_new", pi_bin, cwd)
    try:
        proc = subprocess.run(
            cmd,
            cwd=cwd if cwd else None,
            text=True,
            capture_output=True,
            env=os.environ.copy(),
        )
    except OSError as error:
        emit("ERR", "spawn_failed", str(error))
        return 1
    for line in (proc.stdout or "").splitlines():
        emit("OUT", clean(line, MAX_TEXT))
    for line in (proc.stderr or "").splitlines():
        emit("ERRLINE", clean(line, MAX_PREVIEW))
    emit("EXIT", str(proc.returncode))
    return 0 if proc.returncode == 0 else 1


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        emit("ERR", "usage", "list-workspaces|list-sessions|dump-timeline|run-prompt|new-session")
        return 2
    cmd = argv[1]
    if cmd == "list-workspaces":
        return list_workspaces()
    if cmd == "list-sessions":
        if len(argv) < 3:
            emit("ERR", "usage", "list-sessions <dirname>")
            return 2
        return list_sessions(argv[2])
    if cmd == "dump-timeline":
        if len(argv) < 3:
            emit("ERR", "usage", "dump-timeline <jsonl> [max]")
            return 2
        max_items = 80
        if len(argv) >= 4:
            try:
                max_items = max(1, min(200, int(argv[3])))
            except ValueError:
                pass
        return dump_timeline(argv[2], max_items)
    if cmd == "run-prompt":
        if len(argv) < 4:
            emit("ERR", "usage", "run-prompt <session.jsonl> <cwd>")
            return 2
        return run_prompt(argv[2], argv[3])
    if cmd == "new-session":
        if len(argv) < 3:
            emit("ERR", "usage", "new-session <cwd>")
            return 2
        prompt = sys.stdin.read().strip() or "hello from pi-native"
        return new_session(argv[2], prompt)
    emit("ERR", "unknown_command", cmd)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
