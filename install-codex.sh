#!/usr/bin/env bash
# Install Codex Frontend Skills guidance into a consuming project.
# Copies repo skills and custom agents, then installs or merges active AGENTS.md guidance.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET=""
FORCE=""
DRYRUN=""
CHECK=""
NO_MERGE=""
STYLING="css-modules"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --force) FORCE="1"; shift ;;
    --dry-run) DRYRUN="1"; shift ;;
    --check) CHECK="1"; shift ;;
    --no-merge|--no-import) NO_MERGE="1"; shift ;;
    --styling)
      [[ $# -ge 2 ]] || { echo "error: --styling needs a value" >&2; exit 1; }
      STYLING="$2"; shift 2 ;;
    -*) echo "error: unknown flag '$1'" >&2; exit 1 ;;
    *)
      [[ -z "$TARGET" ]] || { echo "error: multiple targets given" >&2; exit 1; }
      TARGET="$1"; shift ;;
  esac
done

if [[ -z "$TARGET" || ! -d "$TARGET" ]]; then
  echo "usage: ./install-codex.sh /path/to/project [--styling css-modules|tailwind|minimal] [--force] [--dry-run] [--check] [--no-merge]" >&2
  exit 1
fi
# Resolve the project root once. On macOS /tmp is a system symlink to
# /private/tmp; nested install paths are still checked component-by-component.
TARGET="$(cd "$TARGET" && pwd -P)"
[[ "$TARGET" != "$SRC" ]] || { echo "error: target is the rules repo itself" >&2; exit 1; }
[[ "$STYLING" =~ ^[a-z0-9-]+$ ]] || { echo "error: invalid styling profile name" >&2; exit 1; }
[[ -f "$SRC/profiles/$STYLING/profile.json" ]] || { echo "error: unknown styling profile '$STYLING'" >&2; exit 1; }
command -v node >/dev/null || { echo "error: node is required" >&2; exit 1; }

assert_no_symlink_path() {
  local relative_path="$1" current="$TARGET" part
  local parts=()
  [[ "$relative_path" != /* ]] || { echo "error: absolute install path rejected: $relative_path" >&2; exit 1; }
  IFS='/' read -r -a parts <<< "$relative_path"
  for part in "${parts[@]}"; do
    [[ -z "$part" || "$part" == "." ]] && continue
    [[ "$part" != ".." ]] || { echo "error: parent traversal rejected: $relative_path" >&2; exit 1; }
    current="$current/$part"
    [[ ! -L "$current" ]] || { echo "error: refusing symlink install path: $current" >&2; exit 1; }
  done
}

VERSION="$(git -C "$SRC" describe --tags --always --dirty 2>/dev/null || sed -n 's/^## \[\([^]]*\)\].*/v\1/p' "$SRC/CHANGELOG.md" | head -1)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
node "$SRC/scripts/build-codex.mjs" --profile "$STYLING" --output-root "$TMP" >/dev/null

compare_tree() {
  local source_dir="$1" target_dir="$2" identical=0 differs=0 missing=0
  local target_base="${target_dir#$TARGET/}"
  while IFS= read -r -d '' file; do
    local rel="${file#$source_dir/}"
    assert_no_symlink_path "$target_base/$rel"
    if [[ ! -e "$target_dir/$rel" ]]; then missing=$((missing + 1))
    elif cmp -s "$file" "$target_dir/$rel"; then identical=$((identical + 1))
    else differs=$((differs + 1)); fi
  done < <(find "$source_dir" -type f -print0)
  echo "$identical $differs $missing"
}

guidance_state() {
  assert_no_symlink_path "AGENTS.md"
  if [[ ! -f "$TARGET/AGENTS.md" ]]; then echo "missing"; return; fi
  if head -1 "$TARGET/AGENTS.md" | grep -qF '<!-- GENERATED FILE — AGENTS.md is derived'; then
    if cmp -s "$TMP/AGENTS.md" "$TARGET/AGENTS.md"; then echo "synchronized"; else echo "differing"; fi
  elif node "$SRC/scripts/merge-agents.mjs" "$TARGET/AGENTS.md" "$TMP/AGENTS.md" --check >/dev/null 2>&1; then
    echo "synchronized"
  elif grep -qE '<!-- (codex-frontend-skills|fable-skills):(start|end)' "$TARGET/AGENTS.md"; then
    echo "malformed"
  else
    echo "inactive"
  fi
}

if [[ -n "$CHECK" ]]; then
  read -r skills_same skills_diff skills_missing <<< "$(compare_tree "$TMP/.agents/skills" "$TARGET/.agents/skills")"
  read -r agents_same agents_diff agents_missing <<< "$(compare_tree "$TMP/.codex/agents" "$TARGET/.codex/agents")"
  guidance="$(guidance_state)"
  echo "Codex install check ($STYLING): $((skills_same + agents_same)) identical, $((skills_diff + agents_diff)) differ, $((skills_missing + agents_missing)) missing"
  echo "  AGENTS.md guidance: $guidance"
  if [[ -f "$TARGET/.codex/codex-frontend-skills-version" ]]; then
    sed 's/^/  /' "$TARGET/.codex/codex-frontend-skills-version"
  elif [[ -f "$TARGET/.codex/fable-skills-version" ]]; then
    echo "  legacy install stamp (migrates on next install):"
    sed 's/^/    /' "$TARGET/.codex/fable-skills-version"
  else
    echo "  install stamp: missing"
  fi
  exit 0
fi

RUN="run"
[[ -n "$DRYRUN" ]] && RUN="plan" && echo "DRY RUN — nothing will be written"
echo "Codex styling profile: $STYLING"
copied=0; skipped=0; overwritten=0

install_file() {
  local source="$1"
  local relative_path="$2"
  local destination="$TARGET/$relative_path"
  assert_no_symlink_path "$relative_path"
  if [[ -e "$destination" && -z "$FORCE" ]]; then
    skipped=$((skipped + 1))
  elif [[ -e "$destination" ]]; then
    [[ -n "$DRYRUN" ]] || { mkdir -p "$(dirname "$destination")"; cp "$source" "$destination"; }
    overwritten=$((overwritten + 1))
  else
    [[ -n "$DRYRUN" ]] || { mkdir -p "$(dirname "$destination")"; cp "$source" "$destination"; }
    copied=$((copied + 1))
  fi
}

for source_dir in "$TMP/.agents/skills" "$TMP/.codex/agents"; do
  while IFS= read -r -d '' file; do
    rel="${file#$TMP/}"
    install_file "$file" "$rel"
  done < <(find "$source_dir" -type f -print0)
done

assert_no_symlink_path "AGENTS.md"
assert_no_symlink_path "AGENTS.md.codex-frontend-skills"
if [[ ! -f "$TARGET/AGENTS.md" ]]; then
  install_file "$TMP/AGENTS.md" "AGENTS.md"
  echo "[$RUN] AGENTS.md: install"
elif head -1 "$TARGET/AGENTS.md" | grep -qF '<!-- GENERATED FILE — AGENTS.md is derived'; then
  install_file "$TMP/AGENTS.md" "AGENTS.md"
  echo "[$RUN] AGENTS.md: Codex Frontend Skills generated file"
else
  install_file "$TMP/AGENTS.md" "AGENTS.md.codex-frontend-skills"
  if [[ -n "$NO_MERGE" ]]; then
    echo "[$RUN] AGENTS.md: merge skipped; AGENTS.md.codex-frontend-skills is not automatically active"
  elif [[ -n "$DRYRUN" ]]; then
    echo "[$RUN] AGENTS.md: append, migrate, or refresh managed Codex Frontend Skills block"
  else
    node "$SRC/scripts/merge-agents.mjs" "$TARGET/AGENTS.md" "$TMP/AGENTS.md"
  fi
fi

leftovers=""
if [[ "$STYLING" != "css-modules" && -d "$TARGET/.agents/skills/css-modules" ]]; then leftovers=".agents/skills/css-modules"; fi
if [[ "$STYLING" != "tailwind" && -d "$TARGET/.agents/skills/tailwind" ]]; then leftovers="${leftovers:+$leftovers, }.agents/skills/tailwind"; fi
[[ -z "$leftovers" ]] || echo "WARNING: old profile skills remain: $leftovers (remove after review)"

if [[ -z "$DRYRUN" ]]; then
  assert_no_symlink_path ".codex/codex-frontend-skills-version"
  mkdir -p "$TARGET/.codex"
  read -r skills_same skills_diff skills_missing <<< "$(compare_tree "$TMP/.agents/skills" "$TARGET/.agents/skills")"
  read -r agents_same agents_diff agents_missing <<< "$(compare_tree "$TMP/.codex/agents" "$TARGET/.codex/agents")"
  guidance="$(guidance_state)"
  state="synchronized"
  [[ $((skills_diff + agents_diff)) -gt 0 ]] && state="customized"
  [[ $((skills_missing + agents_missing)) -gt 0 ]] && state="partial"
  [[ "$guidance" == "missing" ]] && state="partial"
  [[ "$guidance" == "differing" ]] && state="customized"
  [[ -n "$leftovers" ]] && state="stale"
  [[ "$guidance" == "inactive" ]] && state="inactive"
  [[ "$guidance" == "malformed" ]] && state="invalid"
  printf 'source: https://github.com/Syo-M/codex-frontend-skills\nversion: %s\nstyling: %s\nstate: %s\nagents-guidance: %s\nidentical: %s\ndiffering: %s\nmissing: %s\ninstalled: %s\n' \
    "$VERSION" "$STYLING" "$state" "$guidance" "$((skills_same + agents_same))" "$((skills_diff + agents_diff))" \
    "$((skills_missing + agents_missing))" "$(date +%Y-%m-%d)" > "$TARGET/.codex/codex-frontend-skills-version"
fi

echo "$RUN result: $copied installed, $skipped skipped, $overwritten overwritten — Codex $VERSION"
