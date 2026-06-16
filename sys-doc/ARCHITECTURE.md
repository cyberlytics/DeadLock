# DeadLock — Systemarchitektur (C4)

Diese Datei dokumentiert die Architektur von DeadLock nach dem
[C4-Modell](https://c4model.com/) (Context → Container → Component). Die Diagramme
sind in [Mermaid](https://mermaid.js.org/) geschrieben und werden von GitLab und
GitHub direkt im Browser gerendert — keine externen Tools nötig.

> **Wartung:** Dieses Dokument ist Teil der Codebase und muss bei jeder Änderung an
> Modulgrenzen, Aufrufbeziehungen oder neuen Containern/Komponenten **vor dem Push**
> aktualisiert werden (siehe `CLAUDE.md` → *Architecture Documentation*). Ein veraltetes
> Architekturbild ist schlimmer als keins.

Die Ebenen bauen aufeinander auf:

| Ebene | Frage | Zielgruppe |
|---|---|---|
| **1 Context** | Wer benutzt DeadLock, mit welchen externen Systemen spricht es? | alle |
| **2 Container** | Aus welchen ausführbaren/deploybaren Einheiten besteht es? | Entwickler, Ops |
| **3 Component** | Welche Module gibt es je Container und wie rufen sie sich auf? | Entwickler |

Code-Ebene (Level 4) wird bewusst **nicht** manuell gepflegt — sie generiert die IDE bei
Bedarf und würde sonst sofort veralten.

---

## Level 1 — System Context

DeadLock ist ein asymmetrisches Replay-Multiplayer-Spiel. Dieselbe Person wechselt im
Match die Rollen **Attacker** (läuft, wird aufgezeichnet) und **Defender** (stellt Fallen
gegen das aufgezeichnete Replay); zusätzlich gibt es eine **Spectator**-Sicht.

```mermaid
C4Context
    title Level 1 — System Context: DeadLock

    Person(player, "Spieler", "Tritt als Attacker, Defender oder Spectator an. Verwaltet Account, erstellt Maps, spielt Matches.")

    System(deadlock, "DeadLock", "Browser-basiertes 2D-Plattformer-Puzzle mit Replay-basiertem Asymmetrie-Multiplayer.")

    System_Ext(mongo, "MongoDB", "Persistenz: Accounts, Matches, Maps, Passkey-Credentials.")
    System_Ext(browser, "Webbrowser", "Ausführungsplattform der SPA und der Game-Engine.")

    Rel(player, browser, "bedient")
    Rel(browser, deadlock, "lädt & nutzt", "HTTPS / WebSocket")
    Rel(deadlock, mongo, "liest & schreibt", "Mongoose / TCP")

    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

---

## Level 2 — Container

Das System besteht aus einer **Vue-SPA** mit eingebetteter **PixiJS-Game-Engine** im
Browser und einem **Node.js-Backend**, das in *einem* Prozess sowohl die Express-REST-API
als auch den Socket.IO-Server bedient (siehe
[index.ts](../sys-src/deadlock-backend/src/index.ts) — gemeinsamer HTTP-Server). Die
Game-Engine ist Teil des SPA-Bundles, aber als eigener logischer Container modelliert,
weil sie eine klar abgegrenzte Verantwortung (Physik, Rendering, Replay) hat.

```mermaid
C4Container
    title Level 2 — Container: DeadLock

    Person(player, "Spieler", "Attacker / Defender / Spectator")

    System_Boundary(deadlock, "DeadLock") {
        Container(spa, "Vue SPA", "Vue 3, Pinia, Vue Router", "Views, Routing, State-Stores. Kapselt sämtliche UI und die Backend-Kommunikation.")
        Container(engine, "Game Engine", "PixiJS (im Browser, Teil des SPA-Bundles)", "Physik, Rendering, Aufnahme & Wiedergabe von Replays, Defender-Fallen, Map-Editor.")
        Container(backend, "Backend", "Node.js, Express, Socket.IO", "REST-API (/api/*) + Echtzeit-Lobby. Auth, Matches, Maps, Stats, Leaderboard.")
    }

    ContainerDb(mongo, "MongoDB", "MongoDB", "Accounts, Matches, Maps, Passkey-Credentials")

    Rel(player, spa, "bedient", "HTTPS")
    Rel(spa, engine, "instanziiert & steuert", "TypeScript-Aufrufe")
    Rel(spa, backend, "REST-Aufrufe /api/*", "JSON / HTTPS")
    Rel(spa, backend, "Lobby- & Match-Echtzeit", "Socket.IO / WebSocket")
    Rel(backend, mongo, "liest & schreibt", "Mongoose")

    UpdateLayoutConfig($c4ShapeInRow="2", $c4BoundaryInRow="1")
```

**Anmerkung zur Echtzeit:** REST deckt zustandslose CRUD-Operationen ab
(Auth, Maps, Matches, Stats, Leaderboard). Der Socket.IO-Kanal trägt den flüchtigen
Lobby- und Match-Zustand (Beitritt, Rollenverteilung, Replay-Übertragung, Live-Frames,
Restart-Votes) sowie die **Ranked-Matchmaking-Warteschlange** (`join-ranked-queue`,
nur für angemeldete Spieler — per JWT-Cookie aus dem Handshake authentifiziert) und hält
ihn **in-memory** im Backend
([services/lobby-state.ts](../sys-src/deadlock-backend/src/services/lobby-state.ts)), nicht
in MongoDB. Das Matchmaking selbst (frische Gegner bevorzugt, 2-Min-Rematch-Sperre gegen
die letzten 3 Gegner) ist eine reine Funktion in
[services/matchmaking.ts](../sys-src/deadlock-backend/src/services/matchmaking.ts); ein
gefundenes Paar wird in eine reguläre Lobby gesetzt und durchläuft den bestehenden
`match-start`-Fluss. Der In-Memory-Queue-Zustand ist hinter `lobby-state` gekapselt, sodass
ein späterer Wechsel auf einen geteilten Store (z.B. Redis bei horizontaler Skalierung)
lokal begrenzt bleibt. **Hinweis:** Solange dieser geteilte Store fehlt, setzt der
Lobby- und Queue-Zustand genau **eine Backend-Instanz** voraus — bei mehreren Instanzen
(Load-Balancer) hätte jede ihre eigene Queue und Matchmaking über Instanzgrenzen hinweg
würde nicht funktionieren.

---

## Level 3 — Components

### 3a — Backend (Node.js / Express / Socket.IO)

Bootstrap in [index.ts](../sys-src/deadlock-backend/src/index.ts): erstellt die Express-App
([app.ts](../sys-src/deadlock-backend/src/app.ts)), hängt den Socket.IO-Server an denselben
HTTP-Server und verbindet die DB. `app.ts` montiert alle Router unter `/api/*`. Geschützte
Routen laufen durch `requireAuth`
([middleware/auth.ts](../sys-src/deadlock-backend/src/middleware/auth.ts), JWT aus
httpOnly-Cookie).

**Anmerkung zu `routes/lobby`:** Die Lobby-Route (`/api/lobby`) ist bewusst **nicht** durch
`requireAuth` geschützt. Lobby-Erstellung und -Auflistung sind öffentlich, damit Spieler ohne
Login an einem Match teilnehmen können (Gast-Matchmaking). Das Diagramm zeigt daher keine
`requireAuth`-Kante für `rLobby` — das ist korrekt modelliert, nicht eine fehlende Beziehung.

```mermaid
C4Component
    title Level 3a — Components: Backend

    Container_Boundary(backend, "Backend") {
        Component(app, "app.ts", "Express", "Aggregiert & montiert alle Router unter /api/*")
        Component(idx, "index.ts", "Node http + Socket.IO", "Bootstrap: HTTP-Server, Socket.IO, DB-Connect")

        Component(rAuth, "routes/auth", "Express Router", "Login, Logout, Registrierung. bcrypt + JWT")
        Component(rTotp, "routes/totp", "Express Router", "TOTP-2FA (otplib)")
        Component(rPasskey, "routes/passkey", "Express Router", "WebAuthn / Passkeys")
        Component(rMatches, "routes/matches", "Express Router", "Match-Ergebnisse speichern & abrufen")
        Component(rMaps, "routes/maps", "Express Router", "Maps CRUD")
        Component(rStats, "routes/stats", "Express Router", "Eigene Spielerstatistik")
        Component(rLeader, "routes/leaderboard", "Express Router", "Rangliste (aggregiert aus Matches)")
        Component(rLobby, "routes/lobby", "Express Router", "Lobby anlegen / Code erzeugen")

        Component(mwAuth, "middleware/auth", "Express Middleware", "requireAuth: verifiziert JWT-Cookie")
        Component(socket, "socket/lobbyHandler", "Socket.IO Handler", "join-lobby, match-start, Replays, Live-Frames, Restart-Votes")
        Component(rankedSock, "socket/rankedHandler", "Socket.IO Handler", "join/leave-ranked-queue, Matchmaking-Tick, erzeugt Lobby + match-start")
        Component(sockAuth, "socket/socket-auth", "TS-Modul", "authenticateSocket: JWT-Cookie aus Handshake verifizieren")
        Component(svcMatch, "services/matchmaking", "TS-Modul (pure)", "findMatch: frische Gegner bevorzugt, 2-Min-Rematch-Sperre")
        Component(svcLobby, "services/lobby-state", "In-Memory Map", "lobbies, restartVotes, rankedQueue, recentOpponents — flüchtiger Zustand")
        Component(utilCode, "utils/lobby-code", "TS-Modul", "Erzeugt eindeutige Lobby-Codes")

        Component(mUser, "models/User", "Mongoose", "Account, Passwort-Hash, 2FA")
        Component(mMatch, "models/Match", "Mongoose", "Match-Ergebnis & Runden")
        Component(mMap, "models/Map", "Mongoose", "Gespeicherte Map")
        Component(mPasskey, "models/PasskeyCredential", "Mongoose", "WebAuthn-Credential")
        Component(dbConn, "db/connection", "Mongoose", "Verbindungsaufbau zu MongoDB")
    }

    ContainerDb(mongo, "MongoDB", "MongoDB", "Persistenz")

    Rel(idx, app, "erstellt")
    Rel(idx, socket, "registriert pro Connection")
    Rel(idx, rankedSock, "registriert + startet Matchmaking-Tick")
    Rel(idx, dbConn, "ruft connectDB()")

    Rel(app, rAuth, "/api/auth")
    Rel(app, rTotp, "/api/auth/totp")
    Rel(app, rPasskey, "/api/auth/passkey")
    Rel(app, rMatches, "/api/matches")
    Rel(app, rMaps, "/api/maps")
    Rel(app, rStats, "/api/stats")
    Rel(app, rLeader, "/api/leaderboard")
    Rel(app, rLobby, "/api/lobby")

    Rel(rMatches, mwAuth, "schützt mit")
    Rel(rMaps, mwAuth, "schützt mit")
    Rel(rStats, mwAuth, "schützt mit")
    Rel(rTotp, mwAuth, "schützt mit")
    Rel(rPasskey, mwAuth, "schützt mit")

    Rel(rAuth, mUser, "liest/schreibt")
    Rel(rTotp, mUser, "liest/schreibt")
    Rel(rStats, mUser, "liest")
    Rel(rPasskey, mUser, "liest/schreibt")
    Rel(rPasskey, mPasskey, "liest/schreibt")
    Rel(rMatches, mMatch, "liest/schreibt")
    Rel(rLeader, mMatch, "aggregiert")
    Rel(rMaps, mMap, "liest/schreibt")

    Rel(rLobby, svcLobby, "liest/schreibt")
    Rel(rLobby, utilCode, "nutzt")
    Rel(socket, svcLobby, "liest/schreibt")
    Rel(rankedSock, sockAuth, "authentifiziert mit")
    Rel(rankedSock, svcMatch, "nutzt findMatch")
    Rel(rankedSock, svcLobby, "liest/schreibt (Queue, Lobby)")
    Rel(rankedSock, utilCode, "nutzt")
    Rel(svcLobby, svcMatch, "QueueEntry-Typ")

    Rel(mUser, dbConn, "über")
    Rel(mMatch, dbConn, "über")
    Rel(mMap, dbConn, "über")
    Rel(mPasskey, dbConn, "über")
    Rel(dbConn, mongo, "verbindet", "Mongoose")

    UpdateLayoutConfig($c4ShapeInRow="4", $c4BoundaryInRow="1")
```

### 3b — Frontend-App (Vue / Pinia)

Der [Router](../sys-src/deadlock-frontend/src/router/index.ts) löst Views auf. Views nutzen
zwei Pinia-Stores als Backend-Tor: [auth](../sys-src/deadlock-frontend/src/stores/auth.ts)
(REST gegen `/api/auth` und `/api/stats`) und
[lobby](../sys-src/deadlock-frontend/src/stores/lobby.ts) (Socket.IO-Client, hält die
übertragenen Replays). Map-CRUD läuft über
[api/maps-api](../sys-src/deadlock-frontend/src/api/maps-api.ts). Die spielenden Views
([GameView](../sys-src/deadlock-frontend/src/views/GameView.vue),
[EditorView](../sys-src/deadlock-frontend/src/views/EditorView.vue),
[PlaytestView](../sys-src/deadlock-frontend/src/views/PlaytestView.vue)) instanziieren die
Game-Engine (Level 3c).

```mermaid
C4Component
    title Level 3b — Components: Frontend-App

    Person(player, "Spieler", "")

    Container_Boundary(spa, "Vue SPA") {
        Component(router, "router/index", "Vue Router", "Routen → Views")
        Component(vGame, "GameView / PlaytestView / EditorView", "Vue", "Spiel-, Playtest- & Editor-Sichten")
        Component(vMenu, "MainMenu / Lobby / Account / Login / Register / 2FA / Passkey", "Vue", "Menü-, Lobby- & Account-Sichten")
        Component(vMaps, "MapsView / LeaderboardView", "Vue", "Map-Auswahl & Rangliste")
        Component(comps, "components/*", "Vue", "HUD, LivesHUD, WeaponHUD, RoundProgressHUD, PhaseTimerHUD, MapSelection, EditorToolbar")

        Component(sAuth, "stores/auth", "Pinia", "Login/Logout, eigener Account")
        Component(sLobby, "stores/lobby", "Pinia + socket.io-client", "Lobby-Beitritt, Ranked-Queue, Rollen, Replay-Transfer, Live-Frames")
        Component(apiMaps, "api/maps-api", "fetch", "Maps laden/speichern/löschen")
    }

    Container(engine, "Game Engine", "PixiJS", "siehe Level 3c")
    Container(backend, "Backend", "Express + Socket.IO", "")

    Rel(player, router, "navigiert")
    Rel(router, vGame, "rendert")
    Rel(router, vMenu, "rendert")
    Rel(router, vMaps, "rendert")
    Rel(vGame, comps, "nutzt")
    Rel(vMenu, comps, "nutzt")

    Rel(vMenu, sAuth, "nutzt")
    Rel(vMenu, sLobby, "nutzt")
    Rel(vGame, sLobby, "nutzt")
    Rel(vMaps, apiMaps, "nutzt")
    Rel(vGame, engine, "instanziiert & steuert")

    Rel(sAuth, backend, "/api/auth, /api/stats", "JSON/HTTPS")
    Rel(apiMaps, backend, "/api/maps", "JSON/HTTPS")
    Rel(sLobby, backend, "Lobby-/Match-Events", "Socket.IO")

    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

### 3c — Game Engine (PixiJS)

[GameEngine](../sys-src/deadlock-frontend/src/game/GameEngine.ts) ist der Orchestrator:
erzeugt die PixiJS-`Application`, wählt je Phase eine Szene
([Attacker](../sys-src/deadlock-frontend/src/game/scenes/AttackerScene.ts),
[Defender](../sys-src/deadlock-frontend/src/game/scenes/DefenderScene.ts),
[Spectator](../sys-src/deadlock-frontend/src/game/scenes/SpectatorScene.ts)) und blendet
[CountdownOverlay](../sys-src/deadlock-frontend/src/game/ui/CountdownOverlay.ts) /
[WinScreen](../sys-src/deadlock-frontend/src/game/ui/WinScreen.ts) ein. Szenen teilen sich
die Bausteine Physik, Spieler-Sprite, Tilemap und die Defender-Module. Der Map-Editor ist
ein eigenständiger Modul-Cluster.

```mermaid
C4Component
    title Level 3c — Components: Game Engine

    Container_Boundary(engine, "Game Engine") {
        Component(geng, "GameEngine", "PixiJS", "Orchestrator: Application, Szenenwahl, HUD-Updates")

        Component(scAtt, "scenes/AttackerScene", "TS", "Lauf aufnehmen, Replay erzeugen")
        Component(scDef, "scenes/DefenderScene", "TS", "Fallen platzieren, Replay-Ghost stoppen")
        Component(scSpec, "scenes/SpectatorScene", "TS", "Zuschauer-Sicht")
        Component(scRep, "scenes/ReplayScene", "TS", "Reine Replay-Wiedergabe")

        Component(phys, "physics/Movement", "TS", "applyMovement, Kollision, State")
        Component(player, "player/PlayerSprite", "TS", "Spieler-Darstellung")
        Component(tile, "maps/TileMap", "TS", "Tilemap-Rendering & Kollisionsgeometrie")
        Component(rep, "replay/ReplayPlayer", "TS", "Replay-Frames abspielen")

        Component(defMods, "defender/*", "TS", "trap, obstacle, arrow, placement, placement-preview, weapon-selection, lives, sprites")
        Component(attMods, "attacker/*", "TS", "phase-timer")
        Component(fx, "effects/*", "TS", "particles, presets, shake, EffectsLayer")

        Component(ui, "ui/*", "TS", "CountdownOverlay, WinScreen")
        Component(editor, "editor/*", "TS", "grid, paint, playtest, serial, toolbar, validation")
    }

    %% api/maps-api liegt physisch im SPA-Bundle (siehe 3b), wird aber direkt von der
    %% Engine aufgerufen — ohne Umweg über Vue-Views oder Pinia-Stores. Hier außerhalb
    %% der Container_Boundary modelliert, um diese direkte Engine-seitige Abhängigkeit
    %% sichtbar zu machen. Es handelt sich um dasselbe Modul wie apiMaps in Diagramm 3b.
    Component(apiMaps, "api/maps-api", "fetch", "savedMapToTileMapData — Teil des SPA-Bundles, direkt von der Engine genutzt")

    Rel(geng, scAtt, "aktiviert")
    Rel(geng, scDef, "aktiviert")
    Rel(geng, scSpec, "aktiviert")
    Rel(geng, ui, "blendet ein")
    Rel(geng, apiMaps, "konvertiert Map über")

    Rel(scAtt, phys, "nutzt")
    Rel(scAtt, player, "nutzt")
    Rel(scAtt, tile, "nutzt")
    Rel(scAtt, defMods, "kollidiert mit")
    Rel(scAtt, attMods, "nutzt Timer")
    Rel(scAtt, fx, "emittiert Partikel & Shake")
    Rel(scSpec, fx, "rendert empfangene Effekte")
    Rel(scDef, phys, "nutzt")
    Rel(scDef, player, "nutzt")
    Rel(scDef, tile, "nutzt")
    Rel(scDef, defMods, "platziert, prüft & zeigt Vorschau")
    Rel(scDef, fx, "emittiert Partikel")
    Rel(scSpec, tile, "nutzt")
    Rel(scSpec, player, "nutzt")
    Rel(scRep, tile, "nutzt")
    Rel(scRep, player, "nutzt")
    Rel(scRep, rep, "nutzt")

    Rel(editor, apiMaps, "lädt/speichert")

    UpdateLayoutConfig($c4ShapeInRow="4", $c4BoundaryInRow="1")
```

---

## Legende

| C4-Element | Bedeutung |
|---|---|
| **Person** | Menschlicher Akteur (Spieler) |
| **System** | DeadLock als Ganzes (Level 1) |
| **System_Ext** | Externes System außerhalb unserer Kontrolle |
| **Container** | Separat ausführbare/deploybare Einheit (SPA, Engine, Backend) |
| **ContainerDb** | Datenspeicher (MongoDB) |
| **Component** | Modul/Gruppierung innerhalb eines Containers |
| **Rel** | Gerichteter Aufruf / Abhängigkeit |

## Pflege dieses Dokuments

Die Diagramme spiegeln den Code zum jeweiligen Stand wider. Beim Ändern von
Modulgrenzen oder Aufrufbeziehungen ist das betroffene Diagramm anzupassen. Verlinke
neue Komponenten wie oben mit ihrem Quellpfad (`../sys-src/...`), damit Diagramm und Code
synchron bleiben. Siehe `CLAUDE.md` → *Architecture Documentation* für die Push-Regel.
