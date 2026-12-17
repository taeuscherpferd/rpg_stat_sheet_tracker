# Enforce Prettier formatting before commits

## Scope

Add a Git pre-commit hook that formats staged files using the repo’s pinned Prettier version, configuration, and ignore rules. Install the hook during normal project setup. Add a Prettier check for files changed by each pull request only if it can be added to the existing CI workflow with minimal setup. If added, make it a required merge check.

## Files

- Git hook configuration
- Project package manifest and lockfile if dependencies change
- Existing CI workflow if the formatting check is straightforward to add
- `README.md` for setup and troubleshooting

## Done when

- A commit with an unformatted staged file succeeds and includes the formatted version.
- For a partially staged file, the hook formats the staged content and preserves unstaged edits without committing them.
- The hook skips files that Prettier ignores or does not support. A formatter failure stops the commit, reports the error, and preserves staged and unstaged work.
- Normal project setup installs the hook in a fresh clone. The README explains how to verify the installation.
- If CI enforcement is added, the required check blocks a pull request with unformatted changes even when the local hook was bypassed. The check passes once the changes are formatted.

## Tests to write

Verify the hook manually, including formatting a staged file, preserving unstaged edits in a partially staged file, skipping ignored and unsupported files, and preserving work when formatting fails. If the CI check is added, verify that it fails on an unformatted change and passes after formatting.

## Out of scope

- Repository-wide formatting cleanup and changes to Prettier rules.
- An automated test harness that creates temporary Git repositories.
