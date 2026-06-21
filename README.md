# DeadLock

Browser-based 2D platformer puzzle game with replay-based asymmetric multiplayer.

Two players compete in alternating roles: the **Attacker** runs from start to goal while their
run is recorded; the **Defender** then tries to stop the recorded ghost replay using arrows,
bombs, and spike traps. A match consists of multiple rounds with role swaps.

## Status

| Build |
|-------|
| [![CI](https://github.com/CycleByte/WAE-2026SS-TeamBlau-DeadLock/actions/workflows/ci.yml/badge.svg)](https://github.com/CycleByte/WAE-2026SS-TeamBlau-DeadLock/actions/workflows/ci.yml) |

## Team

Bastian Götz, Julian Schmidt, Oliver Gaar, Lucas Rötzer — WAE 2026SS, Team Blau

## Features

**Gameplay**
- Asymmetric multiplayer: Attacker vs Defender roles with match score tracking
- Replay-based ghost mechanic: recorded attacker run played back for defender to interact with
- Dynamic trap system: arrows, bombs, spike traps with physics-based interactions
- Multi-round matches with role swaps between rounds

**Technical**
- Real-time multiplayer lobbies via Socket.IO
- JWT authentication with optional TOTP 2FA and Passkey (WebAuthn) support
- Persistent user accounts with bcrypt-secured passwords
- Client-side physics and replay recording/playback with PixiJS
- Full TypeScript codebase (frontend, backend, game engine)
- Docker containerization for reproducible local development
- Test-driven development with unit, integration, and E2E test coverage

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) ≥ 24 and [Docker Compose](https://docs.docker.com/compose/) ≥ 2
- **Or**, for local development without Docker:
  - Node.js ≥ 20
  - npm ≥ 10

## Quick Start

### Docker (recommended)

```bash
docker compose up --build
```

| Service  | URL                    |
|----------|------------------------|
| Frontend | http://localhost:5173  |
| Backend  | http://localhost:3000  |

Stop with `Ctrl+C`, then `docker compose down`.

### Local Development

```bash
# Backend (terminal 1)
cd sys-src/deadlock-backend
npm install
npm run dev

# Frontend (terminal 2)
cd sys-src/deadlock-frontend
npm install
npm run dev
```

## Environment Setup

Create a `.env` file in `sys-src/` with the following variables (copy from `sys-src/.env.example`):

```env
# MongoDB
MONGO_USER=deadlock
MONGO_PASSWORD=your-mongo-password-here
MONGO_DB=deadlock

# JWT Authentication
JWT_SECRET=your-jwt-secret-here

# Frontend
FRONTEND_URL=http://localhost:5173
```

**Variables:**
- `MONGO_USER` — MongoDB username for the database container
- `MONGO_PASSWORD` — MongoDB password (change in production)
- `MONGO_DB` — Database name
- `JWT_SECRET` — Secret key for signing JWT tokens (use a strong random value)
- `FRONTEND_URL` — URL of the frontend for CORS and OAuth redirects (used by backend)

## Build

```bash
# Frontend production build
cd sys-src/deadlock-frontend && npm run build

# Backend production build
cd sys-src/deadlock-backend && npm run build
```

## Tests

```bash
# Frontend unit tests
cd sys-src/deadlock-frontend && npm test

# Frontend unit tests with coverage report
cd sys-src/deadlock-frontend && npm test -- --coverage

# Backend unit and integration tests
cd sys-src/deadlock-backend && npm test

# Backend tests with coverage report
cd sys-src/deadlock-backend && npm test -- --coverage
```

## Linting & Type-Checking

```bash
# Frontend (lint includes vue-tsc type-check)
cd sys-src/deadlock-frontend && npm run lint

# Backend
cd sys-src/deadlock-backend && npm run lint
```

## Architecture

This project follows a **C4 model** architecture with three layers:

- **Frontend:** Vue.js 3 SPA with PixiJS game engine for rendering and physics
- **Backend:** Node.js + Express REST API with Socket.IO for real-time lobby state
- **Database:** MongoDB for persistent user, match, and map data

For detailed architecture diagrams, component relationships, and data flow, see [`sys-doc/ARCHITECTURE.md`](sys-doc/ARCHITECTURE.md).

## Project Structure

```
sys-src/
├── deadlock-frontend/    # Vue.js 3 + PixiJS game engine (TypeScript)
│   ├── src/
│   │   ├── api/          # REST API client functions
│   │   ├── components/   # Vue UI components
│   │   ├── composables/  # Reusable Vue composition functions
│   │   ├── game/         # Core game engine
│   │   │   ├── scenes/   # PixiJS scenes (Attacker, Defender, Spectator)
│   │   │   ├── physics/  # Movement, collision detection
│   │   │   ├── defender/ # Trap, arrow, obstacle logic
│   │   │   ├── maps/     # Tile map loading and rendering
│   │   │   ├── player/   # Player sprite and animation
│   │   │   ├── ui/       # In-game overlays and HUDs
│   │   │   └── types.ts  # Shared game types and constants
│   │   ├── router/       # Vue Router configuration
│   │   ├── stores/       # Pinia state management (lobby, auth)
│   │   ├── utils/        # Shared utilities (sound, etc.)
│   │   └── views/        # Page-level Vue components
│   ├── tests/            # Unit and E2E tests
│   └── vite.config.ts    # Vite bundler config
└── deadlock-backend/     # Node.js + Express + Socket.IO (TypeScript)
    ├── src/
    │   ├── routes/       # Express HTTP endpoints
    │   ├── socket/       # Socket.IO event handlers
    │   ├── services/     # Business logic
    │   ├── models/       # MongoDB schemas
    │   ├── middleware/   # Express middleware
    │   └── utils/        # Shared utilities
    └── tests/            # Unit and integration tests

sys-doc/
├── ARCHITECTURE.md       # C4 model architecture diagrams
├── konzeptpapier/        # Functional specification (PDF) — authoritative
└── techrep/              # Technical report (PDF)

docker-compose.yml        # Local development orchestration
.env.example              # Environment variables template
```

## Development Workflow

This project follows **Test-Driven Development (TDD)**:

1. Write a failing test that specifies the desired behaviour
2. Write the minimum production code to make the test pass
3. Refactor while keeping tests green

### Commit Conventions

Commits follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <subject>

<optional body>
```

**Types:** `feat`, `fix`, `refactor`, `test`, `docs`, `style`, `chore`, `ci`, `perf`

**Common scopes:** `frontend`, `backend`, `engine`, `lobby`, `auth`, `replay`, `map`, `ci`

**Example:**
```
test(engine): add failing spec for dash cooldown
feat(engine): add dash with 1.5s cooldown
```

### Branch Naming

Format: `<type>/<short-description>` (lowercase, kebab-case)

Examples:
- `feature/12-attacker-dash`
- `fix/lobby-disconnect-timeout`
- `docs/update-readme`

## Contributing

For the full development guide (TDD workflow, commit rules, architecture update policy, security requirements), see [CLAUDE.md](CLAUDE.md).

All contributions must follow these rules:

1. **Branch from `main`:** Always work on a feature or fix branch, never directly on `main`
2. **Test-first:** Write tests before implementation; maintain ≥ 50% branch coverage per user story
3. **Lint and format:** Run `npm run lint` before pushing; 0 errors required
4. **One concern per commit:** Keep commits focused; one feature per PR
5. **Pull request:** Open a PR linking the related issue; require 1 reviewer approval
6. **Merge strategy:** Use 3-way merge with `--no-ff` (creates merge commit, preserves history)

## License

- **Source code** (`sys-src/`) — [MIT License](LICENSE.sys-src.md)
- **Documentation** (`sys-doc/`) — [Creative Commons Attribution 4.0 International (CC BY 4.0)](LICENSE.sys-doc.md)

WAE 2026SS — Team Blau (Bastian Götz, Julian Schmidt, Oliver Gaar, Lucas Rötzer)

---

**Want to know more?**
- Game mechanics and user stories: See [`sys-doc/konzeptpapier/`](sys-doc/konzeptpapier/)
- Architecture and design: See [`sys-doc/ARCHITECTURE.md`](sys-doc/ARCHITECTURE.md)
- Development guidelines: See [CLAUDE.md](CLAUDE.md)
