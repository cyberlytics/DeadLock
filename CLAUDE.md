# CLAUDE.md

Guidance for Claude Code (and other AI coding assistants) working in this repository.

## Project Overview

DeadLock is a browser-based 2D platformer puzzle game with replay-based asymmetric multiplayer.
Two players compete in alternating roles: the Attacker runs from start to goal while their run
is recorded; the Defender then tries to stop the recorded ghost replay using arrows, bombs, and
spike traps. A match consists of multiple rounds with role swaps.

Course: WAE 2026SS — Team Blau  
Team: Bastian Götz, Julian Schmidt, Lucas Roetzer  

See `DeadLock_Konzeptpapier.pdf` for the full functional and non-functional specification
(personas, user stories US1–US18, MoSCoW priorities, glossary).

---

## Repository Structure

```
sys-src/
├── deadlock-frontend/    # Vue.js SPA + PixiJS game engine
└── deadlock-backend/     # Node.js + Express + Socket.IO
docker-compose.yml        # Local development orchestration
```

---

## Tech Stack

### Frontend (`sys-src/deadlock-frontend/`)

| | |
|---|---|
| Framework | Vue.js 3 (Composition API) |
| Language | TypeScript (strict mode) |
| Game engine | PixiJS (physics, rendering, replay engine) |
| Real-time | Socket.IO client (online lobby) |
| Build | Vite |
| Testing | Vue Test Utils + Vitest (unit), Playwright (E2E) |

### Backend (`sys-src/deadlock-backend/`)

| | |
|---|---|
| Runtime | Node.js |
| Framework | Express (REST API) |
| Real-time | Socket.IO server (lobby state) |
| Language | TypeScript (strict mode) |
| Auth | JWT (httpOnly cookie, 24h validity), bcrypt (≥ 10 rounds) |
| Database | MongoDB |
| Testing | Jest |

### Tooling

| | |
|---|---|
| Linter | ESLint (shared config across frontend and backend where possible) |
| Formatter | Prettier (run via ESLint plugin or pre-commit) |
| Type checking | `tsc --noEmit` in CI |
| Containerization | Docker + Docker Compose |
| CI/CD | GitLab CI/CD (lint → test → build → push image) |
| Deployment | AWS |

---

## Conventions

### Language

- All code, identifiers, and code comments: **English**
- All commit messages, PR titles, and PR descriptions: **English**
- User-facing strings (UI labels, error messages): **German** (target audience is German-speaking)
- Documentation in `docs/`: German is acceptable; this CLAUDE.md and READMEs stay English

### Commit Messages — Conventional Commits

Format: `<type>(<scope>): <subject>`

- Subject: imperative mood, lowercase, no trailing period, ≤ 72 chars
- Body (optional): wrap at 72 chars, explain what and why, not how
- Footer (optional): `Refs #<issue>`, `Closes #<issue>`, `BREAKING CHANGE: ...`

Allowed types:

| Type | Use for |
|---|---|
| `feat` | New feature visible to the user |
| `fix` | Bug fix |
| `refactor` | Code change that neither fixes a bug nor adds a feature |
| `test` | Adding or correcting tests |
| `docs` | Documentation only |
| `style` | Formatting, missing semicolons, etc. (no logic change) |
| `chore` | Tooling, dependencies, build config |
| `ci` | CI/CD configuration |
| `perf` | Performance improvement |

Common scopes: `frontend`, `backend`, `engine`, `lobby`, `auth`, `replay`, `map`, `ci`

Examples:
```
feat(engine): add dash with 1.5s cooldown
fix(lobby): prevent third player from joining full lobby
refactor(replay): extract recording loop into RecordingService
test(auth): cover JWT expiry edge cases
chore(deps): bump pixi.js to 8.x
docs(readme): add local dev setup steps
```

### Branch Naming

Format: `<type>/<short-description>` — lowercase, kebab-case, ≤ 50 chars total.  
When an issue exists: `<type>/<issue-number>-<short-description>`

| Pattern | Example |
|---|---|
| `feature/...` | `feature/12-attacker-dash` |
| `fix/...` | `fix/lobby-disconnect-timeout` |
| `refactor/...` | `refactor/replay-buffer` |
| `chore/...` | `chore/eslint-flat-config` |
| `docs/...` | `docs/architecture-diagram` |

Reserved branches: `main` (protected, deployable), `develop` (integration branch — feature branches merge here first; only `develop` merges into `main` via release PR)

### Pull Requests

- All changes go through PR — direct pushes to `main` are disabled.
- At least 1 reviewer approval required before merge.
- PR must pass CI (lint, type-check, tests, build) before merge.
- PR title follows Conventional Commits format (same as commit subject).
- Merge strategy: 3-way merge with `--no-ff` — always create a merge commit.
- Squash and fast-forward are forbidden because they rewrite history and lose the
  branch topology. In GitLab: set the project merge method to "Merge commit" and
  disable both "Squash" and "Fast-forward merge".
- No rebase onto shared branches. Rebasing rewrites history of commits other
  team members may already have pulled. If `main` has moved while your PR is open,
  merge `main` into your feature branch (`git merge main`) — do not rebase.
- Local cleanup of unpushed commits is fine, but never force-push to a shared branch.
- Link the issue in the PR description: `Closes #<n>`.

---

## Code Style

- **Indentation:** 2 spaces (TypeScript, Vue, JSON, YAML)
- **Quotes:** single quotes in TS/JS; double quotes in JSON; respect Prettier defaults otherwise
- **Semicolons:** required
- **Line length:** 100 chars (`Prettier printWidth: 100`)
- **Imports:** sort and group (external → internal → relative); enforced by ESLint `import/order`
- No `any` unless justified with an inline comment explaining why
- Avoid default exports for components and services — named exports only (better tree-shaking and refactoring)

### Naming

| Target | Convention |
|---|---|
| Files | `kebab-case.ts`, `PascalCase.vue` for components |
| Variables / functions | `camelCase` |
| Types / interfaces / classes | `PascalCase` |
| Constants | `UPPER_SNAKE_CASE` |
| Vue components | multi-word PascalCase (e.g. `LobbyView.vue`, never `Lobby.vue` alone) |

Use ubiquitous-language terms from the Konzeptpapier glossary: `Match`, `Round`, `Phase`, `Run`,
`Replay`, `Map`, `Tile`, `Attacker`, `Defender`, `Trap`, `Projectile`, `Bomb`, `Lobby`, `Account`.
Do not invent synonyms.

---

## Testing

Testing is part of the Definition of Done for every user story — not a separate story.

- Branch coverage ≥ 50 % per implemented user story.
- Unit tests colocate with the code: `foo.ts` → `foo.spec.ts`.
- E2E tests live in `tests/e2e/` at the repo root (Playwright).
- Fixtures under `tests/fixtures/` (replays, maps, payloads — see Konzeptpapier US6, US8, US15).
- Run before pushing: `npm test` in each subproject.

---

## Workflow Quick Reference

```bash
# 1. Sync and create branch
git switch main && git pull
git switch -c feature/<n>-<short-description>

# 2. Work, commit in Conventional Commits style
git add -p
git commit -m "feat(<scope>): <subject>"

# 3. If main moved while you were working, merge it in (do NOT rebase)
git fetch origin
git merge origin/main

# 4. Push and open PR
git push -u origin HEAD
# → open PR on GitLab, link the issue, request review

# 5. After approval: merge via GitLab UI using "Merge commit" (--no-ff)
#    Never use Squash or Fast-forward.
```

---

## Local Development

```bash
docker compose up --build       # full stack (frontend + backend + db)
# or per service:
cd sys-src/deadlock-frontend && npm run dev
cd sys-src/deadlock-backend  && npm run dev
```

<!-- TBD: add concrete ports, env-var template path, seed-data instructions once Sprint 0 settles them -->

---

## Notes for AI Assistants

- Read this file fully before making changes; respect the conventions above.
- Match existing patterns in the touched subproject — do not introduce new libraries or paradigms without discussion.
- Keep diffs focused. One concern per commit, one feature per PR.
- Reference the Konzeptpapier when implementing user stories — acceptance criteria there are authoritative (movement speeds, cooldowns, ammo counts, HTTP codes, etc.).
- Ask before refactoring code that is not directly related to the current task.
- Never rewrite history on shared branches. No `git rebase` onto `main` or any
  pushed branch, no `git push --force` on shared branches, no squashing of pushed
  commits. Use `git merge` (3-way, `--no-ff`) to integrate changes.
- No browser storage (`localStorage`, `sessionStorage`) for game state in artifacts/prototypes — use in-memory state and the backend.
- Security non-negotiables: bcrypt (≥ 10 rounds) for passwords, JWT in httpOnly cookies (never localStorage), server-side validation of all match results.
