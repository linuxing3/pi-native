#!/usr/bin/env python3
"""Line protocol bridge for the Native SDK pi client.

Stdout records are tab-separated. Text fields replace newlines/tabs with spaces.

Catalog:
  list-workspaces
  list-sessions <workspace_dir_name>
  dump-timeline <session.jsonl> [max_items]

Agent:
  run-prompt <session.jsonl> <cwd>     # prompt on stdin
  new-session <cwd>                    # prompt on stdin

Modules:
  list-plugins
  toggle-package                       # package id on stdin
  list-auth
  logout-provider                      # provider id on stdin
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

SEP = "\t"
MAX_PREVIEW = 160
MAX_TEXT = 4000


def agent_home() -> Path:
    home = Path(os.environ.get("HOME", str(Path.home())))
    return home / ".pi" / "agent"


def sessions_root() -> Path:
    return agent_home() / "sessions"


def settings_path() -> Path:
    return agent_home() / "settings.json"


def auth_path() -> Path:
    return agent_home() / "auth.json"


def clean(text: str, limit: int = MAX_TEXT, *, keep_newlines: bool = False) -> str:
    # Record fields are tab-separated one-liners. Preserve structure for
    # markdown chat bodies by mapping newlines to ASCII RS (0x1e).
    nl = "\x1e" if keep_newlines else " "
    out = (
        text.replace("\r", nl)
        .replace("\n", nl)
        .replace("\t", " ")
        .strip()
    )
    if len(out) > limit:
        return out[: limit - 1] + "…"
    return out


def clean_md(text: str, limit: int = MAX_TEXT) -> str:
    return clean(text, limit, keep_newlines=True)


def decode_workspace_name(name: str) -> str:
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


def read_stdin_text() -> str:
    return sys.stdin.read()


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
        stamp = ""
        if "_" in stem:
            stamp, session_id = stem.split("_", 1)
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
                            items.append((role, "text", clean_md(part["text"], MAX_TEXT)))
                else:
                    text = extract_text(content)
                    if text:
                        items.append((role, "text", clean_md(text, MAX_TEXT)))
    except OSError as error:
        emit("ERR", "io_failed", str(error))
        return 1

    if len(items) > max_items:
        items = items[-max_items:]
    emit("OK", "timeline", str(len(items)))
    for kind, name, text in items:
        emit("M", kind, name, text)
    return 0


def find_pi_bin() -> str:
    # Prefer PATH so wrappers/tests can override the binary.
    candidates: list[Path] = []
    path_env = os.environ.get("PATH", "")
    for entry in path_env.split(os.pathsep):
        if not entry:
            continue
        candidates.append(Path(entry) / "pi")
    home = Path(os.environ.get("HOME", str(Path.home())))
    candidates.extend(
        [
            home / ".local" / "bin" / "pi",
            Path("/home/Designers/.nix-profile/bin/pi"),
        ]
    )
    seen: set[str] = set()
    for candidate in candidates:
        key = str(candidate)
        if key in seen:
            continue
        seen.add(key)
        if candidate.is_file() and os.access(candidate, os.X_OK):
            return key
    return "pi"


def stream_pi(cmd: list[str], cwd: str | None, prompt: str) -> int:
    """Run pi in print mode; merge prompt via stdin (avoids argv size limits)."""
    emit("STATUS", "starting", cmd[0])
    env = os.environ.copy()
    # Prefer non-interactive print mode defaults.
    env.setdefault("PI_TELEMETRY", "0")
    try:
        proc = subprocess.Popen(
            cmd,
            cwd=cwd if cwd else None,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            env=env,
            bufsize=1,
        )
    except OSError as error:
        emit("STATUS", "spawn_failed", clean(str(error), MAX_PREVIEW))
        emit("ERR", "spawn_failed", clean(str(error), MAX_PREVIEW))
        return 1

    assert proc.stdin is not None
    assert proc.stdout is not None
    try:
        proc.stdin.write(prompt)
        if not prompt.endswith("\n"):
            proc.stdin.write("\n")
        proc.stdin.close()
    except OSError as error:
        emit("STATUS", "stdin_failed", clean(str(error), MAX_PREVIEW))
        proc.kill()
        proc.wait(timeout=5)
        return 1

    emit("STATUS", "pi_running")
    started = time.time()
    deadline = started + 600.0
    assert proc.stdout is not None
    while True:
        if time.time() > deadline:
            emit("STATUS", "timeout")
            proc.kill()
            proc.wait(timeout=5)
            return 1
        line = proc.stdout.readline()
        if line == "" and proc.poll() is not None:
            break
        if line:
            emit("OUT", clean(line, MAX_TEXT))
    code = proc.wait()
    emit("STATUS", "exit", str(code))
    return 0 if code == 0 else 1


def run_prompt(session_path: str, cwd: str) -> int:
    raw = read_stdin_text()
    # Optional first line: mode<TAB>model  (mode = ask|plan|everything)
    mode = "everything"
    model = ""
    prompt = raw
    if "\n" in raw:
        first, rest = raw.split("\n", 1)
        if "\t" in first and first.split("\t", 1)[0].strip() in ("ask", "plan", "everything"):
            mode, model = first.split("\t", 1)
            mode = mode.strip()
            model = model.strip()
            prompt = rest
    if not prompt.strip():
        emit("ERR", "empty_prompt")
        return 2
    path = Path(session_path)
    if not path.is_file():
        emit("ERR", "session_missing", session_path)
        return 1
    pi_bin = find_pi_bin()
    cmd = [pi_bin, "-p", "--session", session_path]
    if model:
        cmd.extend(["--model", model])
    if mode == "ask":
        cmd.extend(["--exclude-tools", "bash,edit,write"])
    elif mode == "plan":
        cmd.extend(["--exclude-tools", "bash,edit,write"])
        prompt = "[PLAN MODE] Propose a concrete plan only. Do not modify files or run shell commands.\n\n" + prompt
    emit("STATUS", "mode", mode, model or "(default)")
    return stream_pi(cmd, cwd, prompt)


def new_session(cwd: str, prompt: str) -> int:
    pi_bin = find_pi_bin()
    # Optional first line mode\\tmodel (same as run-prompt).
    mode = "everything"
    model = ""
    body = prompt
    if "\n" in prompt:
        first, rest = prompt.split("\n", 1)
        if "\t" in first and first.split("\t", 1)[0].strip() in ("ask", "plan", "everything"):
            mode, model = first.split("\t", 1)
            mode = mode.strip()
            model = model.strip()
            body = rest
    cmd = [pi_bin, "-p", "--name", "pi-native"]
    if model:
        cmd.extend(["--model", model])
    if mode == "ask":
        cmd.extend(["--exclude-tools", "bash,edit,write"])
    elif mode == "plan":
        cmd.extend(["--exclude-tools", "bash,edit,write"])
        body = "[PLAN MODE] Propose a concrete plan only. Do not modify files or run shell commands.\n\n" + body
    return stream_pi(cmd, cwd, body)


def load_settings() -> dict:
    path = settings_path()
    if not path.is_file():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    return data if isinstance(data, dict) else {}


def save_settings(data: dict) -> None:
    path = settings_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass


def list_plugins() -> int:
    settings = load_settings()
    packages = settings.get("packages")
    if not isinstance(packages, list):
        packages = []
    enabled = {str(p) for p in packages if isinstance(p, (str, int, float))}
    rows: list[tuple[str, str, str]] = []
    for pkg in sorted(enabled):
        rows.append((pkg, "package", "on"))

    ext_dir = agent_home() / "extensions"
    if ext_dir.is_dir():
        for entry in sorted(ext_dir.iterdir(), key=lambda p: p.name.casefold()):
            if entry.is_file():
                rows.append((entry.name, "extension", "on"))

    skills_dir = agent_home() / "skills"
    if skills_dir.is_dir():
        for entry in sorted(skills_dir.iterdir(), key=lambda p: p.name.casefold()):
            if entry.is_dir() or entry.suffix in {".md", ".ts", ".js"}:
                rows.append((entry.name, "skill", "on"))

    emit("OK", "plugins", str(len(rows)))
    for name, kind, state in rows:
        emit("P", name, kind, state)
    return 0


def toggle_package() -> int:
    raw = read_stdin_text().strip()
    if not raw:
        emit("ERR", "empty_package")
        return 2
    settings = load_settings()
    packages = settings.get("packages")
    if not isinstance(packages, list):
        packages = []
    pkgs = [str(p) for p in packages if isinstance(p, (str, int, float))]
    if raw in pkgs:
        pkgs = [p for p in pkgs if p != raw]
        state = "off"
    else:
        pkgs.append(raw)
        state = "on"
    settings["packages"] = pkgs
    save_settings(settings)
    emit("OK", "toggle", raw, state)
    return 0


def list_auth() -> int:
    path = auth_path()
    if not path.is_file():
        emit("OK", "auth", "0")
        return 0
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        emit("ERR", "auth_read_failed", clean(str(error), MAX_PREVIEW))
        return 1
    if not isinstance(data, dict):
        emit("OK", "auth", "0")
        return 0
    rows: list[tuple[str, str, str]] = []
    for provider, cred in data.items():
        if not isinstance(cred, dict):
            rows.append((str(provider), "unknown", ""))
            continue
        kind = str(cred.get("type") or "credential")
        expires = ""
        if "expires" in cred:
            expires = str(cred.get("expires") or "")
        rows.append((str(provider), kind, expires))
    emit("OK", "auth", str(len(rows)))
    for provider, kind, expires in rows:
        emit("A", provider, kind, expires)
    return 0


def logout_provider() -> int:
    provider = read_stdin_text().strip()
    if not provider:
        emit("ERR", "empty_provider")
        return 2
    path = auth_path()
    if not path.is_file():
        emit("ERR", "auth_missing")
        return 1
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        emit("ERR", "auth_read_failed", clean(str(error), MAX_PREVIEW))
        return 1
    if not isinstance(data, dict) or provider not in data:
        emit("ERR", "provider_missing", provider)
        return 1
    del data[provider]
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass
    emit("OK", "logout", provider)
    return 0


def set_api_key() -> int:
    """stdin: provider\\tapi_key (never echoed)."""
    raw = read_stdin_text()
    if "\t" not in raw:
        emit("ERR", "usage", "provider<TAB>api_key")
        return 2
    provider, key = raw.split("\t", 1)
    provider = provider.strip()
    key = key.strip()
    if not provider or not key:
        emit("ERR", "empty_fields")
        return 2
    path = auth_path()
    data: dict = {}
    if path.is_file():
        try:
            loaded = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                data = loaded
        except (OSError, json.JSONDecodeError):
            data = {}
    data[provider] = {"type": "api_key", "key": key}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass
    emit("OK", "api_key", provider)
    return 0


def list_worktrees() -> int:
    cwd = read_stdin_text().strip() or None
    try:
        proc = subprocess.run(
            ["git", "worktree", "list", "--porcelain"],
            cwd=cwd,
            text=True,
            capture_output=True,
            env=os.environ.copy(),
            timeout=30,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        emit("ERR", "git_failed", clean(str(error), MAX_PREVIEW))
        return 1
    if proc.returncode != 0:
        emit("ERR", "not_a_repo", clean((proc.stderr or proc.stdout or "")[:MAX_PREVIEW]))
        return 1
    rows: list[tuple[str, str, str]] = []
    path = ""
    head = ""
    branch = ""
    for line in (proc.stdout or "").splitlines():
        if line.startswith("worktree "):
            if path:
                rows.append((path, head, branch or "(detached)"))
            path = line[len("worktree ") :]
            head = ""
            branch = ""
        elif line.startswith("HEAD "):
            head = line[len("HEAD ") :][:12]
        elif line.startswith("branch "):
            ref = line[len("branch ") :]
            branch = ref.split("/")[-1] if ref else ""
        elif line == "":
            if path:
                rows.append((path, head, branch or "(detached)"))
            path = ""
            head = ""
            branch = ""
    if path:
        rows.append((path, head, branch or "(detached)"))
    emit("OK", "worktrees", str(len(rows)))
    for wt_path, wt_head, wt_branch in rows[:64]:
        emit("T", wt_path, wt_head, wt_branch)
    return 0


def add_worktree() -> int:
    """stdin: repo_cwd\\tworktree_path\\tbranch"""
    raw = read_stdin_text().strip()
    parts = raw.split("\t")
    if len(parts) < 3:
        emit("ERR", "usage", "cwd<TAB>path<TAB>branch")
        return 2
    cwd, wt_path, branch = parts[0], parts[1], parts[2]
    if not cwd or not wt_path or not branch:
        emit("ERR", "empty_fields")
        return 2
    try:
        proc = subprocess.run(
            ["git", "worktree", "add", "-b", branch, wt_path],
            cwd=cwd,
            text=True,
            capture_output=True,
            env=os.environ.copy(),
            timeout=60,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        emit("ERR", "git_failed", clean(str(error), MAX_PREVIEW))
        return 1
    if proc.returncode != 0:
        # Retry without -b (branch may exist)
        try:
            proc = subprocess.run(
                ["git", "worktree", "add", wt_path, branch],
                cwd=cwd,
                text=True,
                capture_output=True,
                env=os.environ.copy(),
                timeout=60,
            )
        except (OSError, subprocess.TimeoutExpired) as error:
            emit("ERR", "git_failed", clean(str(error), MAX_PREVIEW))
            return 1
    if proc.returncode != 0:
        emit("ERR", "worktree_add_failed", clean((proc.stderr or "")[:MAX_PREVIEW]))
        return 1
    emit("OK", "worktree_add", wt_path, branch)
    return 0


def _diff_line_specs(lines: list[str]) -> tuple[str, str]:
    added: list[str] = []
    removed: list[str] = []
    for idx, line in enumerate(lines, start=1):
        if idx > 128:
            break
        if line.startswith("+") and not line.startswith("+++"):
            added.append(str(idx))
        elif line.startswith("-") and not line.startswith("---"):
            removed.append(str(idx))
    return ",".join(added), ",".join(removed)


def git_diff() -> int:
    """stdin: repo_cwd. Emits one primary file diff (or empty)."""
    cwd = read_stdin_text().strip() or None
    try:
        proc = subprocess.run(
            ["git", "diff", "--no-color", "--", "."],
            cwd=cwd,
            text=True,
            capture_output=True,
            env=os.environ.copy(),
            timeout=60,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        emit("ERR", "git_failed", clean(str(error), MAX_PREVIEW))
        return 1
    if proc.returncode not in (0, 1):
        emit("ERR", "diff_failed", clean((proc.stderr or "")[:MAX_PREVIEW]))
        return 1
    text = proc.stdout or ""
    if not text.strip():
        emit("OK", "diff", "0")
        return 0
    # Split into per-file hunks; emit up to 8 files.
    chunks = text.split("diff --git ")
    files = 0
    for chunk in chunks:
        if not chunk.strip():
            continue
        first = chunk.splitlines()[0] if chunk.splitlines() else ""
        # "a/foo b/foo"
        path = first
        if " b/" in first:
            path = first.split(" b/", 1)[1].strip()
        body_lines = chunk.splitlines()[1:]
        # Keep a bounded window for the code widget (128 lines max for decorations).
        body_lines = body_lines[:120]
        added, removed = _diff_line_specs(body_lines)
        emit("F", path, added, removed)
        for line in body_lines:
            emit("B", clean(line, MAX_TEXT))
        emit("E")  # end file
        files += 1
        if files >= 8:
            break
    emit("OK", "diff", str(files))
    return 0


def list_agents() -> int:
    """List recent sessions across workspaces as orchestratable agents."""
    root = sessions_root()
    if not root.is_dir():
        emit("OK", "agents", "0")
        return 0
    rows: list[tuple[str, str, str, str]] = []
    for entry in sorted(root.iterdir(), key=lambda p: p.name.casefold()):
        if not entry.is_dir():
            continue
        files = sorted(entry.glob("*.jsonl"), key=lambda p: p.stat().st_mtime, reverse=True)
        for path in files[:3]:
            stem = path.stem
            session_id = stem.split("_", 1)[-1] if "_" in stem else stem
            preview = session_preview(path) or "(empty)"
            cwd = decode_workspace_name(entry.name)
            rows.append((session_id[:12], str(path), workspace_display(cwd), preview))
            if len(rows) >= 24:
                break
        if len(rows) >= 24:
            break
    emit("OK", "agents", str(len(rows)))
    for sid, path, display, preview in rows:
        emit("G", sid, path, display, preview)
    return 0


def list_models() -> int:
    """Emit models from models.json (+ settings default)."""
    settings = load_settings()
    default_provider = str(settings.get("defaultProvider") or "")
    default_model = str(settings.get("defaultModel") or "")
    path = agent_home() / "models.json"
    rows: list[tuple[str, str, str]] = []
    if path.is_file():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            data = {}
        providers = data.get("providers") if isinstance(data, dict) else {}
        if isinstance(providers, dict):
            for provider, cfg in providers.items():
                if not isinstance(cfg, dict):
                    continue
                models = cfg.get("models")
                if not isinstance(models, list):
                    continue
                for m in models:
                    if not isinstance(m, dict):
                        continue
                    mid = str(m.get("id") or "")
                    if not mid:
                        continue
                    full = f"{provider}/{mid}"
                    selected = "1" if full == f"{default_provider}/{default_model}" or mid == default_model else "0"
                    rows.append((full, provider, selected))
    if not rows and default_model:
        full = f"{default_provider}/{default_model}" if default_provider else default_model
        rows.append((full, default_provider or "default", "1"))
    emit("OK", "models", str(len(rows)))
    for full, provider, selected in rows[:80]:
        emit("L", full, provider, selected)
    return 0


def check_update() -> int:
    """Compare local version (stdin) to GitHub latest release tag."""
    import urllib.error
    import urllib.request

    local = read_stdin_text().strip().lstrip("v") or "0.0.0"
    url = "https://api.github.com/repos/linuxing3/pi-native/releases/latest"
    req = urllib.request.Request(url, headers={"User-Agent": "pi-native-update-check"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as error:
        emit("ERR", "update_check_failed", clean(str(error), MAX_PREVIEW))
        return 1
    tag = str(payload.get("tag_name") or "").lstrip("v")
    html = str(payload.get("html_url") or "https://github.com/linuxing3/pi-native/releases")
    if not tag:
        emit("ERR", "no_release")
        return 1

    def parse(v: str) -> tuple[int, ...]:
        parts = []
        for p in v.split("."):
            try:
                parts.append(int("".join(ch for ch in p if ch.isdigit()) or "0"))
            except ValueError:
                parts.append(0)
        return tuple(parts[:3] + [0, 0, 0])[:3]

    newer = parse(tag) > parse(local)
    emit("OK", "update", "1" if newer else "0", tag, local, html)
    return 0


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        emit(
            "ERR",
            "usage",
            "list-workspaces|list-sessions|dump-timeline|run-prompt|new-session|"
            "list-plugins|toggle-package|list-auth|logout-provider|set-api-key|"
            "list-worktrees|add-worktree|git-diff|list-agents|list-models|check-update",
        )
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
        prompt = read_stdin_text().strip() or "hello from pi-native"
        return new_session(argv[2], prompt)
    if cmd == "list-plugins":
        return list_plugins()
    if cmd == "toggle-package":
        return toggle_package()
    if cmd == "list-auth":
        return list_auth()
    if cmd == "logout-provider":
        return logout_provider()
    if cmd == "set-api-key":
        return set_api_key()
    if cmd == "list-worktrees":
        return list_worktrees()
    if cmd == "add-worktree":
        return add_worktree()
    if cmd == "git-diff":
        return git_diff()
    if cmd == "list-agents":
        return list_agents()
    if cmd == "list-models":
        return list_models()
    if cmd == "check-update":
        return check_update()
    emit("ERR", "unknown_command", cmd)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
