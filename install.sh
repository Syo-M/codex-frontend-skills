#!/usr/bin/env bash
# Codex-only public entry point. The implementation remains in
# install-codex.sh so existing local automation can continue to call it.
set -euo pipefail
exec "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/install-codex.sh" "$@"

