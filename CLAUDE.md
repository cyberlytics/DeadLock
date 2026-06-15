# CLAUDE.md

Guidance for Claude Code (and other AI coding assistants) working in this repository.

## Project Overview

DeadLock is a browser-based 2D platformer puzzle game with replay-based asymmetric multiplayer.
Two players compete in alternating roles: the Attacker runs from start to goal while their run
is recorded; the Defender then tries to stop the recorded ghost replay using arrows, bombs, and
spike traps. A match consists of multiple rounds with role swaps.

Course: WAE 2026SS — Team Blau  
Team: Bastian Götz, Julian Schmidt, Lucas Roetzer  

See `sys-doc/konzeptpapier/DeadLock_Konzeptpapier.pdf` for the full functional and
non-functional specification (personas, user stories US1–US18, MoSCoW priorities, glossary).

---

## Repository Structure

```
sys-src/
├── deadlock-frontend/    # Vue.js SPA + PixiJS game engine
└── deadlock-backend/     # Node.js + Express + Socket.IO
sys-doc/
└── konzeptpapier/        # DeadLock_Konzeptpapier.pdf (authoritative spec)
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

> **TDD note on commit types:** Under TDD the failing test and the implementation that
> makes it pass belong to the same logical change. Commit the test first (`test(<scope>):
> add failing spec for ...`) and the implementation second (`feat(<scope>): ...`), so the
> red→green transition is visible in history. Do not bundle untested production code into a
> `feat` commit.

Common scopes: `frontend`, `backend`, `engine`, `lobby`, `auth`, `replay`, `map`, `ci`

Examples:
```
test(engine): add failing spec for dash cooldown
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
- The PR must demonstrate that it was built test-first: tests covering the new behaviour
  are present, and reviewers should be able to see the red→green progression in the commit
  history (a `test` commit preceding the matching `feat`/`fix` commit). PRs that add
  production logic without accompanying tests are not mergeable.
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

## Architecture Documentation

The system architecture is documented as a C4 model (Context → Container → Component)
in [`sys-doc/ARCHITECTURE.md`](sys-doc/ARCHITECTURE.md), using Mermaid diagrams that
render directly on GitLab/GitHub.

- **Keep it in sync — before every `git push`.** Any change that adds, removes, or
  re-wires a module boundary, container, component, or call relationship (new route,
  store, service, scene, model; changed dependency direction; new external system) must
  be reflected in the matching diagram in the *same* PR, before pushing. A diagram that
  no longer matches the code is worse than none.
- Pure behaviour changes inside an existing module (no new boundary or call edge) do not
  require a diagram update.
- Do **not** maintain a Level 4 (code) diagram by hand — the IDE generates it on demand.
- When in doubt whether a change is architecturally significant, update the diagram and
  mention it in the PR description.

### Knowledge Graph (graphify)

A navigable knowledge graph of the whole repository is generated by **graphify** into
`graphify-out/` (interactive `graph.html`, `GRAPH_REPORT.md`, raw `graph.json`). It maps
every file, symbol, and relationship and is a local navigation/onboarding aid — not a
checked-in artifact. `graphify-out/` is git-ignored and must never be committed; it
regenerates from the code.

- **Keep it in sync — before every `git push`.** Any change that adds, removes, renames,
  or re-wires a file, module, component, function, route, store, service, scene, or model
  changes the graph's nodes or edges. Refresh it incrementally before pushing:
  ```bash
  /graphify . --update    # re-extracts only new/changed files (cached, fast)
  ```
  `--update` is cheap: unchanged files are served from cache, so only the files you
  touched are re-extracted.
- Pure behaviour changes inside an existing symbol (no new/renamed file, function, or
  call edge) do not require a graph refresh.
- A full rebuild (`/graphify .`) is only needed after large-scale restructuring or when
  the cache is cleared.

---

## Testing — Test-Driven Development (mandatory)

**Test-Driven Development is mandatory for every implementation in this repository.**
No production code is written before a failing test that requires it exists. This applies
to all subprojects (frontend, backend, engine) and to every user story, bug fix, and
refactor that changes behaviour.

### The Red-Green-Refactor cycle

Every change follows this loop, in this order:

1. **Red** — Write a test that expresses the desired behaviour. Run it and watch it fail
   for the right reason (the behaviour is missing — not a typo or import error). A test
   that has never been seen failing does not count.
2. **Green** — Write the minimum production code needed to make the test pass. Nothing more:
   do not implement behaviour that no test demands yet.
3. **Refactor** — With the test green, clean up production and test code (naming,
   duplication, structure) while keeping all tests green. Refactoring never changes
   behaviour and therefore never needs a new test.

Repeat in small increments. Each cycle should be minutes, not hours.

### Rules

- **Test first, always.** Production code may only be added or changed in response to a
  failing test. If you find yourself writing logic with no failing test pointing at it, stop
  and write the test first.
- **Derive tests from the Konzeptpapier.** Acceptance criteria in
  `sys-doc/konzeptpapier/DeadLock_Konzeptpapier.pdf` (movement speeds, cooldowns, ammo
  counts, HTTP codes, phase transitions, etc.) are the source of truth. Each user story's
  acceptance criteria translate directly into test cases before any implementation begins.
- **Branch coverage ≥ 50 % per implemented user story.** This is a floor, not a target;
  TDD should naturally produce higher coverage. Coverage is enforced in CI and is part of
  the Definition of Done — not a separate story.
- **Tests colocate with the code:** `foo.ts` → `foo.spec.ts`.
- **E2E tests** live in `tests/e2e/` at the repo root (Playwright). For user-story-level
  acceptance, write the E2E/acceptance test first (outer loop), then drive the
  implementation with unit tests (inner loop) — outside-in TDD.
- **Fixtures** under `tests/fixtures/` (replays, maps, payloads — see Konzeptpapier US6,
  US8, US15).
- **Run before pushing:** `npm run lint` and `npm test` in each affected subproject. Both
  must be clean locally before you push (0 lint errors, full test suite green). Warnings
  are not blocking but should be looked at.
- **Bug fixes are TDD too:** reproduce the bug with a failing test first, then fix it. The
  regression test stays in the suite.

### Definition of Done (per user story)

- [ ] Acceptance criteria from the Konzeptpapier captured as tests *before* implementation.
- [ ] All new behaviour driven by tests (red→green visible in commit history).
- [ ] Branch coverage ≥ 50 % for the touched code.
- [ ] Full test suite green locally and in CI.
- [ ] Code refactored, lint and type-check clean.

---

## Workflow Quick Reference

```bash
# 1. Sync and create branch
git switch main && git pull
git switch -c feature/<n>-<short-description>

# 2. RED: write a failing test derived from the Konzeptpapier acceptance criteria
#    (write foo.spec.ts before foo.ts)
npm test            # confirm it fails for the right reason
git add -p
git commit -m "test(<scope>): add failing spec for <behaviour>"

# 3. GREEN: write the minimum code to make the test pass
npm test            # confirm it passes
git add -p
git commit -m "feat(<scope>): <subject>"

# 4. REFACTOR: clean up with the suite green; repeat the cycle in small steps

# 5. If main moved while you were working, merge it in (do NOT rebase)
git fetch origin
git merge origin/main

# 6. Push and open PR (lint clean + full suite green locally first)
npm run lint        # 0 errors required
npm test
git push -u origin HEAD
# → open PR on GitLab, link the issue, request review

# 7. After approval: merge via GitLab UI using "Merge commit" (--no-ff)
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

> **Docker dev caveat — only `src/` is live-mounted.** The compose dev setup
> volume-mounts `sys-src/deadlock-frontend/src` (and the backend `src`) into the
> container, so edits there hot-reload via Vite. Everything **outside `src/`** —
> notably `public/` (sound files, fonts, static assets), `package.json`,
> `index.html`, `vite.config.ts`, `eslint.config.js` — is baked into the image at
> build time and is **not** picked up by a reload or HMR. After changing any of
> those, rebuild the image:
> ```bash
> docker compose up -d --build frontend   # (or `backend`)
> ```
> Symptom of a stale image: a missing `public/` asset (e.g. `/sounds/*.wav`) is
> served as the SPA fallback `index.html` with HTTP 200, so it silently fails to
> load (audio decode fails → no sound) instead of 404-ing.

<!-- TBD: add concrete ports, env-var template path, seed-data instructions once Sprint 0 settles them -->

---

## Notes for AI Assistants

- Read this file fully before making changes; respect the conventions above.
- **Work test-first, without exception.** Before writing or modifying any production code,
  write a failing test that specifies the intended behaviour and confirm it fails for the
  right reason. Only then write the minimum code to make it pass, then refactor. If a task
  cannot be expressed as a failing test first, ask before proceeding.
- Reference the Konzeptpapier (`sys-doc/konzeptpapier/DeadLock_Konzeptpapier.pdf`) when
  implementing user stories — acceptance criteria there are authoritative (movement speeds,
  cooldowns, ammo counts, HTTP codes, etc.) and are the basis for your test cases.
- Match existing patterns in the touched subproject — do not introduce new libraries or paradigms without discussion.
- Keep diffs focused. One concern per commit, one feature per PR. Commit the failing test
  and its implementation as separate, sequential commits so the red→green transition is
  visible.
- Ask before refactoring code that is not directly related to the current task.
- Never rewrite history on shared branches. No `git rebase` onto `main` or any
  pushed branch, no `git push --force` on shared branches, no squashing of pushed
  commits. Use `git merge` (3-way, `--no-ff`) to integrate changes.
- **Before every `git push`, run `npm run lint` in each affected subproject.** If lint
  reports errors, do *not* push — show the errors to the user grouped by file with a
  concrete fix proposal for each (e.g. "rename `_unusedArg`", "remove unused import",
  "config change in `eslint.config.js`"). Wait for the user to approve the fixes before
  applying them. Auto-fixable formatting (`--fix`) may be proposed in the same response.
- **Before every `git push`, check whether the change is architecturally significant**
  (new/removed/re-wired module, container, component, route, store, service, scene, model,
  or external system). If so, update the matching C4 diagram in
  [`sys-doc/ARCHITECTURE.md`](sys-doc/ARCHITECTURE.md) in the same PR before pushing.
- **Before every `git push`, if the change added, removed, renamed, or re-wired any file,
  symbol, or relationship, refresh the knowledge graph** with `/graphify . --update`
  (incremental, cached, no API cost for code). Pure in-symbol behaviour changes need no
  refresh. Do not commit `graphify-out/` — it is git-ignored and regenerates from the code.
- No browser storage (`localStorage`, `sessionStorage`) for game state in artifacts/prototypes — use in-memory state and the backend.
- Security non-negotiables: bcrypt (≥ 10 rounds) for passwords, JWT in httpOnly cookies (never localStorage), server-side validation of all match results.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

**Team setup.** The `/graphify` skill is committed to the repo under
[`.claude/skills/graphify/`](.claude/skills/graphify/), so every teammate gets the command
via `git pull` — no personal install of the skill needed. The underlying `graphifyy` Python
CLI is auto-installed by the skill on first run; to install it manually (or to use the
`graphify` CLI outside Claude Code) run `uv tool install graphifyy` or
`pip install -r requirements-dev.txt` once per machine. Requires Python 3 with `uv` or
`pip` available.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- Keep the graph current: whenever a change adds, removes, renames, or re-wires a file,
  symbol, or relationship, run `graphify update .` (equivalently `/graphify . --update`) —
  incremental and cached, AST-only and no API cost for code. See the *Knowledge Graph
  (graphify)* subsection under *Architecture Documentation* for the full before-push rule.
  Never commit `graphify-out/` (git-ignored).
