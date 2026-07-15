#!/usr/bin/env python3
"""Self-contained structural validation for Codex outputs (stdlib only)."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
failures: list[str] = []


def fail(message: str) -> None:
    failures.append(message)
    print(f"FAIL  {message}", file=sys.stderr)


def jsonish(value: str) -> str:
    value = value.strip()
    if value.startswith(('"', "'")):
        try:
            return str(json.loads(value))
        except json.JSONDecodeError:
            return value[1:-1]
    return value


skills = sorted((ROOT / ".agents/skills").glob("*/SKILL.md"))
description_total = 0
for skill_path in skills:
    source = skill_path.read_text(encoding="utf-8")
    match = re.match(r"^---\n([\s\S]*?)\n---\n([\s\S]+)$", source)
    if not match:
        fail(f"{skill_path.relative_to(ROOT)}: invalid frontmatter")
        continue
    fields = dict(re.findall(r"^([a-z_]+):\s*(.+)$", match.group(1), re.M))
    name = jsonish(fields.get("name", ""))
    description = jsonish(fields.get("description", ""))
    if set(fields) != {"name", "description"}:
        fail(f"{skill_path.relative_to(ROOT)}: frontmatter must contain only name and description")
    if name != skill_path.parent.name:
        fail(f"{skill_path.relative_to(ROOT)}: name does not match directory")
    if not description or "日本語の依頼例" not in description:
        fail(f"{skill_path.relative_to(ROOT)}: missing concise Japanese trigger examples")
    description_total += len(description)

    metadata_path = skill_path.parent / "agents/openai.yaml"
    if not metadata_path.exists():
        fail(f"{metadata_path.relative_to(ROOT)}: missing")
        continue
    metadata_source = metadata_path.read_text(encoding="utf-8")
    values = dict(re.findall(r"^\s{2}([a-z_]+):\s*(.+)$", metadata_source, re.M))
    expected_keys = {"display_name", "short_description", "default_prompt"}
    if set(values) != expected_keys or not metadata_source.startswith("interface:\n"):
        fail(f"{metadata_path.relative_to(ROOT)}: unexpected interface schema")
        continue
    short = jsonish(values["short_description"])
    prompt = jsonish(values["default_prompt"])
    if not 25 <= len(short) <= 64:
        fail(f"{metadata_path.relative_to(ROOT)}: short_description must be 25-64 characters")
    if f"${name}" not in prompt:
        fail(f"{metadata_path.relative_to(ROOT)}: default_prompt must mention ${name}")

if description_total > 5000:
    fail(f"Codex skill descriptions total {description_total} characters (budget: 5000)")

agent_paths = sorted((ROOT / ".codex/agents").glob("*.toml"))
for agent_path in agent_paths:
    source = agent_path.read_text(encoding="utf-8")
    data = {
        key: jsonish(match.group(1)) if (match := re.search(rf"^{key}\s*=\s*(.+)$", source, re.M)) else ""
        for key in ("name", "description", "sandbox_mode")
    }
    instructions = re.search(r'^developer_instructions\s*=\s*"""([\s\S]*?)"""\s*$', source, re.M)
    data["developer_instructions"] = instructions.group(1).strip() if instructions else ""
    for key in ("name", "description", "developer_instructions", "sandbox_mode"):
        if not data.get(key):
            fail(f"{agent_path.relative_to(ROOT)}: missing {key}")
    expected_sandbox = "workspace-write" if data.get("name") == "test-author" else "read-only"
    if data.get("sandbox_mode") != expected_sandbox:
        fail(f"{agent_path.relative_to(ROOT)}: sandbox_mode must be {expected_sandbox}")

plugin_root = ROOT / "plugins/codex-frontend-skills"
manifest_path = plugin_root / ".codex-plugin/plugin.json"
manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
if plugin_root.name != manifest.get("name"):
    fail("Codex plugin folder and manifest name differ")
if not re.fullmatch(r"\d+\.\d+\.\d+", str(manifest.get("version", ""))):
    fail("Codex plugin version is not strict semver")
for key in ("description", "author", "skills", "interface"):
    if not manifest.get(key):
        fail(f"Codex plugin manifest missing {key}")
plugin_skills = sorted((plugin_root / "skills").glob("*/SKILL.md"))
if len(plugin_skills) != len(skills):
    fail(f"Codex plugin has {len(plugin_skills)} skills; repo has {len(skills)}")

hooks = json.loads((ROOT / ".codex/hooks.json").read_text(encoding="utf-8"))
if hooks != {"hooks": {}}:
    fail(".codex/hooks.json must stay explicitly disabled until prompt-capable hooks exist")
if (ROOT / ".codex/hooks").exists():
    fail("Dormant imported hook scripts must not live under .codex/hooks")

if failures:
    print(f"\n{len(failures)} Codex validation failure(s).", file=sys.stderr)
    raise SystemExit(1)
print(
    f"OK  Codex structure: {len(skills)} skills ({description_total} description chars), "
    f"{len(agent_paths)} agents, plugin manifest and disabled hooks valid"
)
