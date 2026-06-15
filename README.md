# DeadLock

Browser-based 2D platformer puzzle game with replay-based asymmetric multiplayer.

Two players compete in alternating roles: the **Attacker** runs from start to goal while their
run is recorded; the **Defender** then tries to stop the recorded ghost replay using arrows,
bombs, and spike traps. A match consists of multiple rounds with role swaps.

## Team

Bastian Götz, Julian Schmidt, Lucas Roetzer — WAE 2026SS, Team Blau

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) ≥ 24 and [Docker Compose](https://docs.docker.com/compose/) ≥ 2
- **Or**, for local development without Docker:
  - Node.js ≥ 20
  - npm ≥ 10

## Run (Docker — recommended)

```bash
docker compose up --build
```

| Service  | URL                    |
|----------|------------------------|
| Frontend | http://localhost:5173  |
| Backend  | http://localhost:3000  |

Stop with `Ctrl+C`, then `docker compose down`.

## Run (local development)

```bash
# Backend
cd sys-src/deadlock-backend
npm install
npm run dev

# Frontend (separate terminal)
cd sys-src/deadlock-frontend
npm install
npm run dev
```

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

# Backend tests
cd sys-src/deadlock-backend && npm test
```

## Project Structure

```
sys-src/
├── deadlock-frontend/    # Vue.js 3 + PixiJS game engine (TypeScript)
└── deadlock-backend/     # Node.js + Express + Socket.IO + MongoDB (TypeScript)
sys-doc/
├── konzeptpapier/        # Functional specification (PDF)
└── techrep/              # Architecture technical report (PDF)
docker-compose.yml
```
