# DeadLock — Code-Übersicht & aktueller Projektstand

> Stand: Mai 2026 · Branch: `Grundstrurktur-erweitern` · Team Blau

---

## 1. Was ist DeadLock?

DeadLock ist ein **Replay-basiertes asymmetrisches 1v1-Spiel**. Zwei Spieler teilen sich eine Runde in zwei Phasen:

1. **Angreifer-Phase** — Spieler A steuert seine Figur von Start (S) zum Ziel (G). Jede Bewegung wird Frame-genau aufgezeichnet.
2. **Verteidiger-Phase** — Spieler B sieht das aufgezeichnete Replay als transparenten Ghost und versucht ihn mit Pfeilen, Fallen oder Bomben zu stoppen, bevor er das Ziel erreicht.

Ein Match geht über **5 Runden** (Best-of-5). Pro Runde gibt es einen Punkt — entweder für den Angreifer (Ghost erreicht Ziel) oder den Verteidiger (Ghost getroffen). Beide Spieler wechseln nicht die Rollen; wer welche Rolle hat, wird beim Spielstart festgelegt.

---

## 2. Projektstruktur

```
WAE-2026SS-TeamBlau-DeadLock/
├── sys-src/
│   ├── deadlock-frontend/     # Vue 3 + PixiJS (Port 5173)
│   └── deadlock-backend/      # Node.js + Express + Socket.io (Port 3000)
└── sys-doc/
    ├── konzeptpapier/         # Konzeptpapier (LaTeX)
    ├── techrep/               # Technischer Bericht (LaTeX)
    └── CODE_STATUS.md         # ← dieses Dokument
```

---

## 3. Tech-Stack

| Schicht | Technologie | Zweck |
|---|---|---|
| Game-Renderer | **PixiJS v8** (WebGL) | Karte, Sprites, Ghost-Replay |
| Frontend UI | **Vue 3** + Vite + Tailwind | Menüs, Lobby, Leaderboard, Auth |
| State | **Pinia** | Reaktiver App-Zustand |
| Routing | **Vue Router** | SPA-Navigation |
| Real-time | **Socket.io** (Client + Server) | Lobby-Events, Match-Start |
| Backend | **Node.js + Express** | REST-API, JWT-Auth |
| Datenbank | **PostgreSQL** + raw SQL | User, Matches, Custom Maps |
| Auth | **JWT** (httpOnly Cookie) + **bcrypt** | Sichere Anmeldung |
| Build | **Vite** | Frontend-Bundle, Dev-Server-Proxy |
| Tests | **Vitest** (Unit) + **Playwright** (E2E) | Frontend; Jest für Backend |

---

## 4. Wie der Code funktioniert

### 4.1 Spielablauf (Frontend)

```
GameView.vue
  └── GameEngine.ts             ← Runden-Controller
        ├── AttackerScene.ts    ← Phase 1: Spieler steuert, Recorder zeichnet auf
        │     ├── Movement.ts   ← Pure-Function Physik (Gravitation, Dash, Kollision)
        │     ├── TileMap.ts    ← Karte rendern + isSolid()-Abfragen
        │     ├── ReplayRecorder.ts ← Frame-by-Frame aufzeichnen
        │     └── PlayerSprite.ts   ← Animations-Sprite (prozedural gezeichnet)
        └── DefenderScene.ts    ← Phase 2: Ghost-Replay + Waffen-Interaktion
              ├── TileMap.ts    (dieselbe Karte)
              └── ReplayPlayer.ts ← Replay-Timestamps → Ghost-Position
```

**Datenfluss pro Runde:**

```
1. AttackerScene.mount()
     → Physik-Loop startet, ReplayRecorder.start()
     → Jeder Frame: applyMovement() → neue Position → recorder.record()
     → Ziel erreicht ODER 30s um → recorder.stop() → ReplayData

2. DefenderScene.mount(replayData)
     → Spieler wählt Waffe (1/2/3), startet Replay mit Leertaste
     → Jeder Frame: replayPlayer.tick() → ghostSprite-Position aktualisieren
     → Kolisionscheck: Pfeil/Bombe/Falle vs. Ghost-AABB
     → defenderWon = true/false → GameEngine.advanceRound()

3. GameEngine.advanceRound()
     → Punktestand aktualisieren, 'score-update' Event an Vue
     → Runde 5 fertig → 'match-end' Event
```

### 4.2 Physik (`Movement.ts`)

Die Physik ist eine **pure function** — kein State-Objekt wird mutiert, stattdessen wird ein neues `MovementState` zurückgegeben. Das macht sie direkt unit-testbar (siehe `tests/unit/movement.spec.ts`).

**Wichtige Werte:**
- Gravitation: `1200 px/s²`
- Sprung: exakt 3 Kacheln hoch (aus kinematischer Formel abgeleitet: `v = √(2·g·h)`)
- Dash: `600 px/s` für `0.2s`, danach `1.5s` Cooldown
- Kollision: Tile-basiertes AABB-Modell (Y zuerst, dann X)

**Bekannte Einschränkung:** Diagonale Kollisionen (Spieler trifft Kachelecke) werden nicht separat behandelt — bei schnellen Bewegungen könnte der Spieler durch Ecken "rutschen".

### 4.3 Replay-System

| Klasse | Aufgabe |
|---|---|
| `ReplayRecorder` | Zeichnet jeden Frame auf: `{ timestamp, x, y, action }` |
| `ReplayPlayer` | Wandelt elapsed-Zeit in einen Frame-Index um (kein echter Interpolations-Algorith­mus — letzter Frame vor dem Timestamp) |

**Timestamp-Format:** Absolut in ms seit Phase-Start (`performance.now() - startTime`), nicht Delta. Dadurch ist die Wiedergabe framerate-unabhängig.

### 4.4 Backend

```
src/
├── index.ts          ← HTTP-Server + Socket.io init
├── app.ts            ← Express + CORS + Routes registrieren
├── db/
│   └── connection.ts ← PostgreSQL Pool
├── routes/
│   ├── auth.ts       ← POST /api/auth/register, /login, /logout
│   ├── matches.ts    ← POST /api/matches (Match-Ergebnis speichern)
│   ├── leaderboard.ts← GET  /api/leaderboard
│   ├── stats.ts      ← GET  /api/stats/me
│   └── lobby.ts      ← GET  /api/lobby/:id (REST, nicht Socket)
├── socket/
│   └── lobbyHandler.ts ← join-lobby, player-ready, disconnecting
└── middleware/
    └── auth.ts       ← JWT aus httpOnly-Cookie verifizieren
```

**Auth-Flow:**
1. `POST /api/auth/register` → bcrypt-Hash → in DB speichern
2. `POST /api/auth/login` → Hash vergleichen → JWT als httpOnly-Cookie setzen
3. Geschützte Routen prüfen Cookie via `requireAuth`-Middleware

**Match-Flagging:** Matches mit `duration_seconds < 5` oder `rounds_played > 5` werden automatisch als `flagged = true` markiert (einfaches Anti-Cheat).

### 4.5 Online-Lobby (Socket.io)

```
Client                          Server (lobbyHandler.ts)
  │                                    │
  ├─ join-lobby ──────────────────────►│ lobbies.set(id, [player])
  │◄─────────────────── lobby-update ──┤ broadcast an alle im Room
  │                                    │
  ├─ player-ready ────────────────────►│ status = 'ready'
  │◄─────────────────── lobby-update ──┤
  │◄─────────────────── match-start ───┤ (wenn beide ready)
  │                                    │
  ├─ [disconnect] ─────────────────────┤ 10s Grace Period
  │◄───────────── opponent-disconnected┤ (nach Timeout)
```

Lobbies leben nur im RAM (`Map<string, LobbyPlayer[]>`). Bei Server-Neustart gehen alle offenen Lobbies verloren — für den aktuellen Projektscope akzeptabel.

---

## 5. Vue-Views & Routing

| Route | View | Beschreibung |
|---|---|---|
| `/` | `MainMenuView` | Startseite mit Spielmodus-Auswahl |
| `/game` | `GameView` | PixiJS-Canvas + HUD |
| `/lobby/:id?` | `LobbyView` | Warteraum für Online-Matches |
| `/leaderboard` | `LeaderboardView` | Top-50 nach Wins, filterbar |
| `/maps` | `MapsView` | Kartenübersicht (6 Maps) |
| `/login` | `LoginView` | Login-Formular |
| `/register` | `RegisterView` | Registrierung |

**Vue vs. PixiJS Trennung:**
- Alles was "App-UI" ist → Vue (Menüs, Formulare, HUD-Overlay)
- Alles was auf dem Spielfeld passiert → PixiJS (Canvas, z-index: 0)
- Vue-Overlays schweben mit `z-index: 10+` über dem Canvas

---

## 6. Aktueller Stand — Was funktioniert

| Feature | Status | Notizen |
|---|---|---|
| Grundstruktur Frontend (Vue + PixiJS) | ✅ Fertig | Vite-Setup, Router, Pinia |
| Grundstruktur Backend (Express + Socket.io) | ✅ Fertig | CORS, JWT-Middleware |
| Physik-Engine (Bewegung, Dash, Sprung, Kollision) | ✅ Fertig | Vollständig unit-getestet |
| Replay-System (Aufnahme + Wiedergabe) | ✅ Fertig | Frame-genaue Wiedergabe |
| Angreifer-Phase (Steuerung, Kamera) | ✅ Fertig | WASD + Pfeiltasten |
| Verteidiger-Phase (Pfeil, Falle, Bombe) | ✅ Fertig | 3 Waffen implementiert |
| TileMap-Renderer + Kollision | ✅ Fertig | Neo-Brutalist Stil |
| PlayerSprite (prozedural, 5 Animationen) | ✅ Fertig | Violet + Teal Varianten |
| GameEngine (5-Runden-Loop, Scoring) | ✅ Fertig | Events für Vue-HUD |
| Auth (Register, Login, Logout) | ✅ Fertig | JWT + bcrypt |
| Match-Ergebnis in DB speichern | ✅ Fertig | Inkl. einfaches Anti-Cheat |
| Leaderboard-API | ✅ Fertig | Top-50, filterbar |
| Online-Lobby via Socket.io | ✅ Fertig | Grundfunktion (join + ready) |
| 6 Maps (JSON-Dateien) | ✅ Fertig | Cavern, Open Sky, Maze, ... |
| Docker-Setup | ✅ Fertig | Multi-Stage für dev + prod |
| Unit Tests (Physik) | ✅ Fertig | `tests/unit/movement.spec.ts` |
| E2E Test (Playwright) | ✅ Minimal | Nur Main-Menu-Smoke-Test |

---

## 7. Was noch fehlt / TODO

| Feature | Priorität | Notizen |
|---|---|---|
| **Online-Spielablauf via Socket.io** | Hoch | Lobby→Match-Start verbindet noch nicht mit GameEngine; aktuell nur lokaler Modus spielbar |
| **Rollen-Zuweisung online** | Hoch | Wer ist Angreifer, wer Verteidiger? Noch nicht über Socket synchronisiert |
| **Replay-Übertragung zum Server** | Hoch | Im Online-Modus muss das Replay von Spieler A zu Spieler B via Socket übertragen werden |
| **Deadlock-Flash-Animation** | Mittel | `#E24B4A` Screen-Flash laut GDD, noch nicht implementiert |
| **Audio (@pixi/sound)** | Mittel | Techno-Ambient Loop, Echo-Sounds, Deadlock-Crash — alle fehlen noch |
| **Power-Tokens** | Mittel | Echo-Löschen, Freeze, Mirror — im GDD beschrieben, nicht implementiert |
| **ELO-System** | Mittel | Backend-Logik fehlt noch |
| **Mehr E2E-Tests** | Niedrig | Nur 1 Playwright-Test vorhanden |
| **Nginx-Config für Produktion** | Niedrig | In Dockerfile referenziert, Datei fehlt |
| **Mobile-Steuerung** | Niedrig | Touch-Events fehlen |
| **Stage-Modifikatoren** | Niedrig | Gravitation, Zeitlupe etc. laut GDD |

---

## 8. Bekannte Bugs / Schwachstellen

1. **Diagonale Kollision:** Bei hoher Geschwindigkeit kann der Spieler durch Kachel-Ecken "rutschen" — vereinfachte Y-dann-X Auflösung
2. **Ghost-Sprite ist ein Platzhalter:** `DefenderScene` rendert den Ghost als einfaches blaues Rechteck, nicht als `PlayerSprite`
3. **Kamera nur in AttackerScene:** In `DefenderScene` gibt es kein Kamera-Scrolling — bei großen Karten sieht man ggf. nur einen Teil
4. **CORS `origin: '*'`** im Socket.io-Server — in Produktion auf den Frontend-Origin einschränken
5. **Lobby-State in RAM:** Bei Server-Neustart gehen offene Lobbies verloren
6. **Online → Game-Übergang fehlt:** `match-start` Event in `LobbyView` navigiert noch nicht zur GameView und startet kein Match

---

## 9. Farbsystem (Design-System CSS-Variablen)

```css
--bg:      #2C2C2A   /* Anthrazit, Haupt-Hintergrund */
--violet:  #7F77DD   /* Spieler A, UI-Akzent A */
--teal:    #1D9E75   /* Spieler B, UI-Akzent B */
--red:     #E24B4A   /* Deadlock-Flash, Ziel-Kachel */
--fg:      #F0EDE6   /* Primärer Text */
--fg-dim:  #9B9891   /* Sekundärer Text */
--solid:   #1A1A18   /* Canvas-Hintergrund */
```

---

## 10. Dateipfade der wichtigsten Dateien

| Datei | Beschreibung |
|---|---|
| `sys-src/deadlock-frontend/src/game/GameEngine.ts` | Match-Controller, Runden-FSM |
| `sys-src/deadlock-frontend/src/game/scenes/AttackerScene.ts` | Angreifer-Phase |
| `sys-src/deadlock-frontend/src/game/scenes/DefenderScene.ts` | Verteidiger-Phase |
| `sys-src/deadlock-frontend/src/game/physics/Movement.ts` | Physik (pure function) |
| `sys-src/deadlock-frontend/src/game/replay/ReplayRecorder.ts` | Bewegungsaufnahme |
| `sys-src/deadlock-frontend/src/game/replay/ReplayPlayer.ts` | Ghost-Wiedergabe |
| `sys-src/deadlock-frontend/src/game/maps/TileMap.ts` | Karte rendern + Kollision |
| `sys-src/deadlock-frontend/src/game/types.ts` | Typen + Spielkonstanten |
| `sys-src/deadlock-frontend/src/stores/lobby.ts` | Pinia Store (Socket.io) |
| `sys-src/deadlock-backend/src/index.ts` | Server-Einstiegspunkt |
| `sys-src/deadlock-backend/src/socket/lobbyHandler.ts` | Online-Lobby Events |
| `sys-src/deadlock-backend/src/routes/auth.ts` | Register / Login / Logout |
| `sys-src/deadlock-backend/src/routes/matches.ts` | Match-Ergebnis speichern |
