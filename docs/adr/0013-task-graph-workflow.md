# Slices are built with the task-graph workflow

Date: 2026-11-12, updated 2026-11-16 (skill v2). Status: accepted.

## Context

Slices 7 to 9 were large (AI ingestion, Supabase, AI-first sources). The user wanted parallel sub-agents with tests that cannot be bent to pass.

## Decision

- Each slice is cut into a graph of boxes (DAG). The user approves the graph before any work starts ("validated").
- Per box: a test-author writes boolean tests, they are locked (`.graph/locks/<id>.txt`), then an implementer codes in its own git worktree (`.graph/worktrees/<id>`, branch `tg-sliceN-<id>`), then a verifier checks. Tests are never weakened; a test may change only by a test-author with the user's approval.
- A failure gets a root-cause diagnosis before any retry. Caps: 40 attempts total, 5 failures per area, same error twice calls a fixer.
- Gates (`gate-*`) run integration tests offline. `gate-final` runs `npm test`, typecheck, lint, the schema test and an Android export. Then the user checks on the phone, then a PR. The human merges to `main`.
- Integration branch `tg-sliceN` (worktree `.graph/worktrees/_integration`), merges with `--no-ff`, commits titled `<id>: <title>`.
- Sub-agents run on Sonnet at low effort, Haiku for easy checks.
- State lives in `.graph/` (git-excluded): `truth.md` (outcome, scope, locked acceptance), `state.json` (nodes, events, area failures), `upd.py`, `dashboard.html` (served with `python -m http.server 8765 -d .graph`).
- Commits and PRs carry no AI attribution lines.

## Consequences

- `.graph/` is local only: a new session must read `docs/HANDOFF.md` for the graph state.
- Worktrees use a `node_modules` junction; remove it with `[System.IO.Directory]::Delete` before `git worktree remove --force`.
