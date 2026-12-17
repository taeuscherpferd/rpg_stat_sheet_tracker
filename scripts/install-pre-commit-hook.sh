#!/bin/bash
# Installs the RLRPG pre-commit hook for this repository.
#
# The hook lives in githooks/pre-commit and is activated with a local Git
# configuration entry so every contributor on a machine that runs this script
# shares the same formatting behavior. Run it after 'pnpm install' in a fresh
# clone, or invoke it through 'pnpm prepare' automatically.
#
# Outside a Git working tree the hook is not needed and cannot be configured, so
# the script exits successfully instead of failing. This keeps non-Git consumers
# of the tree (for example the homelab release built from a Git archive) able to
# run 'pnpm install' while fresh clones still install the hook.

set -euo pipefail

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Not a Git working tree; skipping pre-commit hook installation."
  exit 0
fi

project_root="$(git rev-parse --show-toplevel)"
hook_target="$project_root/githooks/pre-commit"

if [[ ! -x "$hook_target" ]]; then
  echo "Missing $hook_target." >&2
  exit 1
fi

git config core.hooksPath githooks
echo "pre-commit hook installed at githooks/pre-commit"
