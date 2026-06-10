# DeadLock — Code-Übersicht & aktueller Projektstand

> Stand: Mai 2026 · Branch: `feature/us7-online-multiplayer-lobby` → `main` · Team Blau

---

## 1. Was ist DeadLock?

DeadLock ist ein **Replay-basiertes asymmetrisches 1v1-Spiel**. Zwei Spieler teilen sich eine Runde in zwei Phasen:

1. **Angreifer-Phase** — Spieler A steuert seine Figur von Start (S) zum Ziel (G). Jede Bewegung wird Frame-genau aufgezeichnet.
2. **Verteidiger-Phase** — Spieler B sieht das aufgezeichnete Replay als transparenten Ghost und platziert Pfeile, Fallen und Hindernisse, um zukünftige Angreifer-Runs zu erschweren.

Ein Match endet, sobald ein Spieler 4 Runden gewonnen hat. Lives sind match-übergreifend — 0 Lives = sofortiges Ende für den Angreifer.

---

## 2. Projektstruktur

```
WAE-2026SS-TeamBlau-DeadLock/
├── sys-src/
│   ├── deadlock-frontend/     # Vue 3 + PixiJS (Port 5173)
│   └── deadlock-backend/      # Node.js + Express + Socket.IO (Port 3000)
└── sys-doc/
    ├── konzeptpapier/         # Konzeptpapier (LaTeX, authoritative spec)
    ├── techrep/               # Technischer Bericht (LaTeX)
    └── CODE_STATUS.md         # ← dieses Dokument
```

---

## 3. Tech-Stack

| Schicht | Technologie | Zweck |
|---|---|---|
| Game-Renderer | **PixiJS v8** (WebGL) | Karte, Sprites, Ghost-Replay |
| Frontend UI | **Vue 3** + Vite | Menüs, Lobby, Leaderboard, Auth |
| State | **Pinia** | Reaktiver App-Zustand (inkl. Lobby/Socket) |
| Routing | **Vue Router** | SPA-Navigation |
| Real-time | **Socket.IO v4** | Lobby-Events, Match-Start, Replay-Austausch, Live-Streaming |
| Backend | **Node.js + Express** | REST-API, JWT-Auth |
| Datenbank | **MongoDB** | User, Matches |
| Auth | **JWT** (httpOnly Cookie, 24h) + **bcrypt** (≥10 Rounds) | Sichere Anmeldung |
| Build | **Vite** | Frontend-Bundle, Dev-Server-Proxy |
| Tests | **Vitest** (Unit) + **Playwright** (E2E) | Frontend; Jest für Backend |

---

## 4. Wie der Code funktioniert

### 4.1 Spielablauf — Lokal

```
GameView.vue
  └── GameEngine.ts               ← Match-Controller, Runden-FSM
        ├── startAttackerPhase()  → AttackerScene (Spieler steuert, Lives-HUD)
        │     ├── Movement.ts     ← Pure-Function Physik
        │     ├── TileMap.ts      ← Karte rendern + isSolid()
        │     └── PlayerSprite.ts ← Animations-Sprite (prozedural gezeichnet)
        └── startDefenderPhase()  → DefenderScene (Ghost-Replay + Waffen)
              ├── TileMap.ts
              ├── weapon-selection.ts  ← Pfeil/Falle/Hindernis-State
              └── placement.ts         ← Kollisions- und Tile-Validierung
```

**Datenfluss pro lokaler Runde:**
1. `AttackerScene` läuft → Frames werden in `ReplayFrame[]` aufgezeichnet → Ziel erreicht oder Lives = 0
2. `ReplayData` (Frames + MapId + Duration) wird an `DefenderScene` übergeben
3. Verteidiger platziert Waffen während Ghost das Replay abspielt
4. `DefenderReplayData` (Frames + ArrowPlacements + Traps + Obstacles) wird gespeichert
5. Nächste Angreifer-Phase spielt Ghost-Replays aller Verteidiger-Runden gleichzeitig ab

### 4.2 Spielablauf — Online

```
GameView.vue (attacker role)          GameView.vue (defender role)
  │                                         │
  runAttackerLoop()                         runDefenderLoop()
  │                                         │
  ├─► engine.runAttackerRound()             ├─► engine.startSpectator(null)
  │     (attacker plays, streams live)      │     (spectates attacker live)
  │                                         │
  ├─► goal reached → emitAttackerReplay()  │
  │                                         │
  ├─► engine.startSpectator(replay)         ├─► waitForAttackerReplay() resolves
  │     (spectates defender live)           │
  │                                         ├─► engine.showYourTurn()
  │                                         │
  │                                         ├─► engine.runDefenderRound()
  │                                         │     (defender places weapons, streams live)
  │                                         │
  ├─► waitForDefenderReply() resolves       ├─► round ends → emitDefenderReplay()
  │
  ├─► engine.showYourTurn()
  │
  └─► runAttackerLoop([...defenderReplays, newDefReplay])
```

**Wichtig:** Im Online-Modus sind Lives und Waffen-HUD vollständig aktiv — identisch zum lokalen Modus. `runAttackerRound` und `runDefenderRound` in `GameEngine.ts` akzeptieren denselben `onHudUpdate`-Callback wie die lokalen Äquivalente.

### 4.3 Physik (`Movement.ts`)

Pure-function: gibt neues `MovementState` zurück, mutiert nichts.

| Parameter | Wert |
|---|---|
| Gravitation | 1200 px/s² |
| Sprung | ~3 Kacheln hoch (v = √(2·g·h)) |
| Dash | 600 px/s für 0.2s, 1.5s Cooldown |
| Kollision | Tile-basiertes AABB (Y zuerst, dann X) |

### 4.4 Waffen-System (`defender/`)

| Datei | Aufgabe |
|---|---|
| `weapon-selection.ts` | State-Machine: welche Waffe ist aktiv, wie viele Schuss noch |
| `placement.ts` | `isValidPlacement()` — verhindert Überschneidungen, prüft Tile-Typ |
| `trap.ts` | Spike-Trap: AABB-Kollision mit Angreifer |
| `obstacle.ts` | Bewegliches Hindernis: `obstacleHitbox(placement, elapsed)` |
| `sprites.ts` | Grafik-Factories für Trap und Obstacle |
| `lives.ts` | `createLives()`, `takeHit()`, `isEliminated()` — match-weiter Leben-Pool |

Lebensverluste passieren **ausschließlich in AttackerScene**. DefenderScene ist immun — der Ghost wird nicht getroffen.

### 4.5 HUD-System

`GameEngine` sendet bei jedem Treffer und Waffenwechsel ein `GameHudUpdate` an `GameView.vue`:

```typescript
interface GameHudUpdate {
  phase: 'attacker' | 'defender' | 'transition'
  attacker?: AttackerHudUpdate   // { lives: LivesState }
  defender?: DefenderHudUpdate   // { weapons: WeaponState, lives: LivesState }
}
```

- **`LivesHUD`** (oben rechts): sichtbar wenn `livesTotal > 0`, zeigt Herzen
- **`WeaponHUD`** (unten Mitte): sichtbar wenn `phase === 'defender' && weaponState`
- **`RoundProgressHUD`** (oben Mitte): immer sichtbar, zeigt Rundenfortschritt
- **Hit-Flash**: roter Schleier bei Lebensverlust (CSS-Animation, 0.3s)
- `phase: 'transition'` während Countdowns → WeaponHUD wird ausgeblendet

---

## 5. Online-Multiplayer — Socket.IO-Protokoll

### 5.1 Socket.IO Verbindung

- Pfad: `/socket.io` (Vite-Proxy leitet auf Backend weiter)
- Transport: WebSocket mit Polling-Fallback
- Server-Room = `lobbyId` (6-stelliger alphanumerischer Code, z.B. `ABC123`)

### 5.2 Lobby-Phase (vor dem Match)

```
Client → Server                  Payload
─────────────────────────────────────────────────────────────────
join-lobby                       { lobbyId: string, playerName: string, password?: string }
player-ready                     { lobbyId: string }

Server → Client(s)               Payload
─────────────────────────────────────────────────────────────────
lobby-update          (broadcast) LobbyPlayer[]
                                  LobbyPlayer = { id, name, status: 'connected'|'ready' }
lobby-full            (sender)    —
lobby-error           (sender)    { message: string, code?: 'WRONG_PASSWORD' }
match-start           (broadcast) { lobbyId: string, players: LobbyPlayer[] }
opponent-disconnected (broadcast) —  (nach 10s Grace Period)
```

**Passwort-Schutz:** Wenn eine Lobby `isPrivate: true` hat, muss `join-lobby` ein korrektes `password`-Feld liefern. Bei fehlendem oder falschem Passwort wird `lobby-error` mit `code: 'WRONG_PASSWORD'` gesendet und der Join abgebrochen.

**Rollen-Zuweisung:** Client legt Rolle anhand der `match-start`-Payload fest:
```typescript
myRole = socket.id === players[0].id ? 'attacker' : 'defender'
```
Der erste Spieler, der der Lobby beitrat (Index 0), ist der Angreifer.

**Navigation:** `match-start` löst automatisch `router.push('/game?mode=online&lobby=<id>')` aus — direkt im Pinia-Store, nicht in der View.

### 5.3 Match-Phase — Vollständiges Event-Protokoll

```
Attacker Client                 Server                     Defender Client
      │                            │                               │
      │── game:map-selected ───────►│                               │
      │   { lobbyId, mapId }        │                               │
      │                            │── game:start (broadcast) ─────►│
      │                            │   { mapId }                    │
      │                            │                               │
      │  [Attacker plays round]     │    [Defender spectates live]  │
      │── game:live-frame ─────────►│── game:live-frame (relay) ───►│
      │   { lobbyId, frame:         │   { frame:                    │
      │     {x,y,facing} }          │     {x,y,facing} }            │
      │                            │                               │
      │── game:attacker-replay ────►│── game:attacker-replay ───────►│
      │   { lobbyId, replay }       │   (relay, excl. sender)       │
      │                            │   { replay: ReplayData }      │
      │                            │                               │
      │  [Attacker spectates live]  │    [Defender plays round]     │
      │◄── game:live-frame ─────────│◄── game:live-frame (relay) ───│
      │                            │                               │
      │◄── game:live-shot ──────────│◄── game:live-shot (relay) ────│
      │   { shot:                  │   { lobbyId, shot:            │
      │     {startX,startY,vx,vy}} │     {startX,startY,vx,vy} }  │
      │                            │                               │
      │◄── game:defender-replay ───│◄── game:defender-replay ──────│
      │   { defReplay, defenderWon}│   (relay, excl. sender)       │
      │                            │   { lobbyId, defReplay, defenderWon }
      │                            │                               │
      │  [Repeat for next round]   │                               │
      │                            │                               │
      │── game:over ───────────────►│── game:over (relay) ──────────►│
      │   { lobbyId, winner }       │   { winner: 'attacker'|       │
      │                            │     'defender' }              │
```

**Live-Streaming:** `game:live-frame` wird alle ~50ms gesendet (~20 fps). Nur der aktive Spieler sendet; der Zuschauer empfängt und rendert in `SpectatorScene`. Die Callbacks `onLiveFrame` / `offLiveFrame` und `onLiveShot` / `offLiveShot` werden vom Pinia-Store verwaltet (nicht `socket.on` / `socket.off` — nur ein Listener gleichzeitig).

### 5.4 Neustart-Votierung

```
Player A                        Server                     Player B
    │── game:restart-vote ────────►│── game:restart-vote ──────────►│
    │   { lobbyId }               │   (relay, excl. sender)        │
    │                            │                               │
    │◄── game:restart-vote ───────│◄── game:restart-vote ──────────│
    │                            │   (nach Spieler B's Vote)      │
    │                            │                               │
    │                            │  [beide Votes vorhanden]       │
    │◄── game:restart (broadcast)─│── game:restart (broadcast) ────►│
```

Votes werden server-seitig in `restartVotes: Map<lobbyId, Set<socketId>>` gesammelt. Bei 2 Votes wird `game:restart` an alle im Room gesendet und der Vote-State gelöscht.

### 5.5 Channel-System im Pinia-Store

Der Pinia-Store (`stores/lobby.ts`) verwendet `makeChannel<T>()` für one-shot async Koordination:

```typescript
// makeChannel: queue-or-callback Pattern
// receive(item) → falls Listener wartet, rufe ihn sofort; sonst in Queue
// wait(cb)      → falls Queue nicht leer, nimm erstes Element; sonst speichere Listener
```

| Channel | Typ | Auslöser (empfangen) | Konsument |
|---|---|---|---|
| `gameStartCh` | `string` (mapId) | `game:start` | `waitForGameStart()` |
| `attackerReplayCh` | `unknown` | `game:attacker-replay` | `waitForAttackerReplay()` |
| `defenderReplyCh` | `{defReplay, defenderWon}` | `game:defender-replay` | `waitForDefenderReply()` |
| `gameOverCh` | `string` (winner) | `game:over` | `waitForGameOver()` |
| `restartCh` | `void` | `game:restart` | `waitForRestart()` |

`resetGameChannels()` muss nach jedem Spielende aufgerufen werden, damit gequeuete Events den nächsten Match nicht kontaminieren. Wird in `handleRestart()` in `GameView.vue` aufgerufen.

### 5.6 Relay-Logik: `io.to()` vs. `socket.to()`

| Verwendung | Methode | Effekt |
|---|---|---|
| Lobby-Updates, Match-Start, Game-Start, Restart | `io.to(lobbyId).emit(...)` | Broadcast an **alle** im Room (inkl. Sender) |
| Replay-Austausch, Live-Frames, Live-Shots, Game-Over | `socket.to(lobbyId).emit(...)` | Relay nur an den **anderen** Spieler (excl. Sender) |

### 5.7 Server-State

```typescript
// Beide Maps sind in-memory (RAM), kein persistenter Storage
lobbies: Map<string, {
  players:      LobbyPlayer[]
  matchStarted: boolean
  name:         string          // benutzerdefiniert oder "Room#<n>"
  isPrivate:    boolean         // true wenn Passwort gesetzt
  password?:    string          // nur vorhanden wenn isPrivate === true
}>
restartVotes: Map<string, Set<string>>  // lobbyId → Set<socketId>
```

Lobbies werden 5s nach `match-start` aus dem RAM gelöscht (Cleanup via `setTimeout`). Bei Server-Neustart gehen alle offenen Lobbies verloren — für den aktuellen Scope akzeptabel.

---

## 6. Backend — REST-API

```
POST   /api/auth/register     { username, email, password } → JWT-Cookie
POST   /api/auth/login        { usernameOrEmail, password }  → JWT-Cookie
POST   /api/auth/logout       —
GET    /api/leaderboard       → [{ username, wins, losses }]
GET    /api/stats/me          → { wins, losses, winRate }
POST   /api/maps              (auth) { title, cols, rows, tiles } → Map-Dokument
GET    /api/maps              → [Map-Dokument]
POST   /api/lobby             { name?: string, password?: string } → { lobbyId }
GET    /api/lobby             → { lobbies: [{ id, name, playerCount, isFull, isPrivate, inProgress }] }
GET    /api/lobby/:id         → { id, name, playerCount, isFull, isPrivate, inProgress }
```

**Lobby-Endpunkte:**
- `POST /api/lobby` — erstellt eine neue Lobby. `name` ist optional (Default: `Room#<n>`, max. 40 Zeichen). `password` ist optional (max. 72 Zeichen); wenn gesetzt, wird die Lobby als privat markiert. Überschreitet `name` oder `password` die Längenlimits, antwortet der Server mit HTTP 400 und legt keine Lobby an. Das Passwort erscheint **nie** in GET-Antworten.
- `GET /api/lobby` — listet alle aktiven Lobbies. Enthält `isFull: true` sobald 2 Spieler verbunden sind und `inProgress: true` sobald das Match gestartet ist, damit das Frontend laufende und volle Räume als nicht beitretbar kennzeichnen kann.
- `GET /api/lobby/:id` — Metadaten zu einer einzelnen Lobby (gleiche Felder wie der Listenendpunkt). Wird vom Frontend genutzt, um vor dem Beitritt zu prüfen, ob eine via Code oder Link adressierte Lobby privat ist, sodass ein Passwort-Prompt erscheinen kann statt eines `WRONG_PASSWORD`-Fehlers. Antwortet mit `404`, wenn die Lobby nicht existiert.

**Auth-Flow:** JWT aus httpOnly-Cookie, 24h Gültigkeit. `requireAuth`-Middleware prüft bei geschützten Routen.

---

## 7. Vue-Views & Routing

| Route | View | Beschreibung |
|---|---|---|
| `/` | `MainMenuView` | Startseite |
| `/game?mode=online&lobby=<id>` | `GameView` | Online-Match |
| `/game?map=<id>` | `GameView` | Lokales Match |
| `/lobby/:id?` | `LobbyView` | Warteraum (Lobby-Code, Ready-Button) |
| `/leaderboard` | `LeaderboardView` | Top-50 nach Wins |
| `/maps` | `MapsView` | Kartenübersicht |
| `/editor` | `EditorView` | Map-Editor |
| `/playtest` | `PlaytestView` | Map-Test |
| `/login` | `LoginView` | Login |
| `/register` | `RegisterView` | Registrierung |

**Online-Einstieg:** `LobbyView` sendet `player-ready` → `match-start` navigiert automatisch zu `/game?mode=online&lobby=<id>`. Rollen-Zuweisung (Angreifer/Verteidiger) und Start-Flow werden aus `lobby.myRole` bestimmt.

---

## 8. Wichtige Datei-Übersicht

| Datei | Beschreibung |
|---|---|
| `sys-src/deadlock-frontend/src/game/GameEngine.ts` | Match-Controller; `start()` lokal, `runAttackerRound()` / `runDefenderRound()` online |
| `sys-src/deadlock-frontend/src/game/scenes/AttackerScene.ts` | Angreifer-Phase: Physik, Lives, Kollision mit Waffen, Live-Streaming |
| `sys-src/deadlock-frontend/src/game/scenes/DefenderScene.ts` | Verteidiger-Phase: Ghost-Replay, Waffen-Platzierung, Live-Streaming |
| `sys-src/deadlock-frontend/src/game/scenes/SpectatorScene.ts` | Zuschauer-Ansicht: rendert Live-Frame-Stream + Live-Shot-Arrows |
| `sys-src/deadlock-frontend/src/game/physics/Movement.ts` | Physik (pure function) |
| `sys-src/deadlock-frontend/src/game/maps/TileMap.ts` | Karte rendern + Kollision |
| `sys-src/deadlock-frontend/src/game/defender/lives.ts` | Lives-State-Machine |
| `sys-src/deadlock-frontend/src/game/defender/weapon-selection.ts` | Waffen-State-Machine |
| `sys-src/deadlock-frontend/src/game/defender/placement.ts` | Tile-Validierung für Waffen |
| `sys-src/deadlock-frontend/src/game/types.ts` | Alle Typen: `ReplayData`, `DefenderReplayData`, `TileMapData`, Konstanten |
| `sys-src/deadlock-frontend/src/stores/lobby.ts` | Pinia-Store: Socket.IO-Client, Channel-System, alle Emit/Wait-Methoden |
| `sys-src/deadlock-frontend/src/views/GameView.vue` | Haupt-View: lokal + online Game-Loops, HUD-Overlays, Neustart-Voting |
| `sys-src/deadlock-frontend/src/views/LobbyView.vue` | Lobby-UI: Lobby-Code anzeigen, Ready-Button |
| `sys-src/deadlock-backend/src/socket/lobbyHandler.ts` | Alle Socket.IO-Events server-seitig |
| `sys-src/deadlock-backend/src/services/lobby-state.ts` | In-Memory-State: `lobbies`, `restartVotes` |

---

## 9. Aktueller Stand — Implementierte User Stories

| User Story | Feature | Status |
|---|---|---|
| US1 | Grundspiel lokal (Attacker + Defender, Replay) | ✅ Fertig |
| US2 | Waffen (Pfeil, Falle, Hindernis) + Lives-System + Waffen-HUD | ✅ Fertig |
| US3 | Karten-Editor | ✅ Fertig |
| US4 | Leaderboard + Stats | ✅ Fertig |
| US5 | Auth (Register, Login, Passkey) | ✅ Fertig |
| US6 | Map-Auswahl im Spiel | ✅ Fertig |
| US7 | Online-Multiplayer-Lobby + vollständiger Match-Flow | ✅ Fertig |
| US7 | Live-Streaming (Gegner in Echtzeit zusehen) | ✅ Fertig |
| US7 | Neustart-Voting nach Game-Over | ✅ Fertig |
| US7 | Waffen- und Lives-HUD im Online-Modus | ✅ Fertig |
| US7 | Raum-Suche: Raumliste mit Name, Spielerzahl, Öffentlich/Privat | ✅ Fertig |
| US7 | Passwort-geschützte Räume (privat/öffentlich beim Erstellen wählbar) | ✅ Fertig |
| US7 | Benutzerdefinierter Raumname beim Erstellen (Default: Room#N) | ✅ Fertig |

---

## 10. Bekannte Einschränkungen

| Bereich | Einschränkung |
|---|---|
| Server-State | Lobbies und Votes leben nur im RAM — Server-Neustart löscht alle; Raumpasswörter werden ebenfalls nur im RAM gehalten (Klartext, da ephemer) |
| CORS | Socket.IO-Server nutzt `origin: '*'` — in Produktion einschränken |
| `defenderWon` | Immer `false` aus DefenderScene (Ghost ist immun) — Gewinn-Erkennung via `game:over` im Attacker |
| Diagonale Kollision | Bei hoher Geschwindigkeit kann Spieler durch Tile-Ecken rutschen |
| Kein Reconnect | Verbindungsabbruch > 10s → `opponent-disconnected`, kein automatischer Reconnect |
| `game:live-frame` nur ein Listener | `onLiveFrame` / `offLiveFrame` erlaubt nur einen aktiven Callback gleichzeitig |

---

## 11. Farbsystem

```css
--bg:      #2C2C2A   /* Anthrazit, Haupt-Hintergrund */
--violet:  #7F77DD   /* Spieler A (Angreifer), UI-Akzent */
--teal:    #1D9E75   /* Spieler B (Verteidiger), UI-Akzent */
--red:     #E24B4A   /* Deadlock-Flash, Ziel-Kachel */
--fg:      #F0EDE6   /* Primärer Text */
--fg-dim:  #9B9891   /* Sekundärer Text */
--solid:   #1A1A18   /* Canvas-Hintergrund */
```
