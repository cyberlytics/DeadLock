import { Application, Container, Graphics, Text } from 'pixi.js'
import type { TileMapData, ReplayData, ReplayFrame, CharacterAction } from '../types'
import { TILE_SIZE, PLAYER_W, PLAYER_H } from '../types'
import { TileMap } from '../maps/TileMap'
import { applyMovement, createMovementState } from '../physics/Movement'
import type { MovementState } from '../physics/Movement'
import { PlayerSprite } from '../player/PlayerSprite'

const COUNTDOWN_SECONDS = 3

function getAction(s: MovementState): CharacterAction {
  if (s.dashing)              return 'dash'
  if (!s.onGround && s.vy < 0) return 'jump'
  if (!s.onGround)             return 'fall'
  if (s.vx !== 0)              return 'run'
  return 'idle'
}

export class AttackerScene {
  private app: Application
  private mapData: TileMapData
  private onComplete: (replay: ReplayData) => void
  private tileMap!: TileMap
  private player!: PlayerSprite
  // worldContainer wird für die Kamera-Scroll-Logik verschoben (nicht die Stage selbst)
  private worldContainer = new Container()
  private debugBox = new Graphics()
  private movState = createMovementState(0, 0)
  private input = { left: false, right: false, jump: false, dash: false }
  private ticker: ((ticker: { deltaMS: number }) => void) | null = null

  // Replay-Aufzeichnung
  private elapsed = 0          // ms seit Phase-Start
  private frames: ReplayFrame[] = []
  private replayData: ReplayData | null = null

  private goalReached = false
  private countdownRemaining = 0
  private overlay: Container | null = null
  private countdownLabel: Text | null = null

  constructor(app: Application, mapData: TileMapData, onComplete: (replay: ReplayData) => void) {
    this.app = app
    this.mapData = mapData
    this.onComplete = onComplete
  }

  mount() {
    this.app.stage.addChild(this.worldContainer)

    this.tileMap = new TileMap(this.mapData)
    this.worldContainer.addChild(this.tileMap.container)

    const start = this.tileMap.startPosition
    this.movState = createMovementState(start.x, start.y)

    this.player = new PlayerSprite('violet')
    this.player.container.x = start.x + PLAYER_W / 2
    this.player.container.y = start.y
    this.worldContainer.addChild(this.player.container)
    this.worldContainer.addChild(this.debugBox)

    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keyup', this.onKey)

    // deltaMS → Sekunden-Delta für framerate-unabhängige Physik
    this.ticker = (ticker) => this.update(ticker.deltaMS / 1000, ticker.deltaMS)
    this.app.ticker.add(this.ticker)
  }

  // Arrow-Function damit `this` auch als Event-Listener korrekt gebunden bleibt
  private onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown'
    if (e.code === 'KeyA' || e.code === 'ArrowLeft')  this.input.left  = down
    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.input.right = down
    if (e.code === 'Space' || e.code === 'KeyW')      this.input.jump  = down
    if (e.code === 'ShiftLeft')                        this.input.dash  = down
  }

  private update(dt: number, deltaMS: number) {
    if (this.goalReached) {
      this.tickCountdown(dt)
      return
    }

    this.elapsed += deltaMS

    this.movState = applyMovement(
      this.movState, this.input, dt,
      (tx, ty) => this.tileMap.isSolid(tx, ty),
      (tx, ty) => this.tileMap.isPlatform(tx, ty),
    )

    // Frame aufzeichnen
    this.frames.push({
      timestamp: this.elapsed,
      x: this.movState.x,
      y: this.movState.y,
      facing: this.movState.facing,
      action: getAction(this.movState),
    })

    this.player.container.x = this.movState.x + PLAYER_W / 2
    this.player.container.y = this.movState.y
    this.player.update(this.movState.facing)

    this.debugBox.clear()
      .rect(this.movState.x, this.movState.y, PLAYER_W, PLAYER_H)
      .stroke({ color: 0x00ff00, width: 2 })

    this.updateCamera()

    if (this.isOnGoal()) this.startCountdown()
  }

  private isOnGoal(): boolean {
    const goal = this.tileMap.goalPosition
    return (
      this.movState.x < goal.x + TILE_SIZE &&
      this.movState.x + PLAYER_W > goal.x &&
      this.movState.y < goal.y + TILE_SIZE &&
      this.movState.y + PLAYER_H > goal.y
    )
  }

  private startCountdown() {
    this.goalReached = true

    // Replay-Daten zum Zeitpunkt des Ziel-Erreichens einfrieren
    this.replayData = {
      frames: this.frames,
      mapId: this.mapData.id,
      duration: this.elapsed + 100,  // 100ms Puffer damit letzter Frame vollständig abgespielt wird
    }

    this.countdownRemaining = COUNTDOWN_SECONDS

    const sw = this.app.screen.width
    const sh = this.app.screen.height

    // Overlay liegt auf app.stage (nicht worldContainer) → scrollt nicht mit der Kamera
    this.overlay = new Container()

    // Abgedunkelter Hintergrund
    const bg = new Graphics()
    bg.rect(0, 0, sw, sh).fill({ color: 0x000000, alpha: 0.55 })
    this.overlay.addChild(bg)

    // Zentriertes Panel
    const panelW = 320
    const panelH = 200
    const px = (sw - panelW) / 2
    const py = (sh - panelH) / 2

    const panel = new Graphics()
    panel.rect(px, py, panelW, panelH).fill(0x1A1A18)
    panel.rect(px, py, panelW, panelH).stroke({ color: 0x7F77DD, width: 2 })
    this.overlay.addChild(panel)

    // Titel
    const title = new Text({
      text: 'SPIELERWECHSEL',
      style: {
        fill: '#A09ACC',
        fontSize: 14,
        fontFamily: 'Space Mono, monospace',
        fontWeight: 'bold',
        letterSpacing: 3,
      },
    })
    title.anchor.set(0.5)
    title.x = sw / 2
    title.y = py + 52
    this.overlay.addChild(title)

    // Countdown-Zahl
    this.countdownLabel = new Text({
      text: String(COUNTDOWN_SECONDS),
      style: {
        fill: '#7F77DD',
        fontSize: 80,
        fontFamily: 'Space Mono, monospace',
        fontWeight: 'bold',
      },
    })
    this.countdownLabel.anchor.set(0.5)
    this.countdownLabel.x = sw / 2
    this.countdownLabel.y = py + 130
    this.overlay.addChild(this.countdownLabel)

    this.app.stage.addChild(this.overlay)
  }

  private tickCountdown(dt: number) {
    this.countdownRemaining -= dt

    if (this.countdownLabel) {
      this.countdownLabel.text = String(Math.max(1, Math.ceil(this.countdownRemaining)))
    }

    if (this.countdownRemaining <= 0) {
      this.removeOverlay()
      this.onComplete(this.replayData!)
    }
  }

  private removeOverlay() {
    if (this.overlay) {
      this.app.stage.removeChild(this.overlay)
      this.overlay.destroy({ children: true })
      this.overlay = null
    }
  }

  private updateCamera() {
    const worldW = this.mapData.width  * TILE_SIZE
    const worldH = this.mapData.height * TILE_SIZE
    const sw = this.app.screen.width
    const sh = this.app.screen.height

    // Spieler-Mittelpunkt in Weltkoordinaten
    const px = this.movState.x + TILE_SIZE * 0.5
    const py = this.movState.y + TILE_SIZE * 0.5

    // Welt kleiner als Screen → zentrieren; sonst: Spieler in Bildschirmmitte halten, Welt-Grenzen respektieren
    this.worldContainer.x = worldW <= sw
      ? (sw - worldW) / 2
      : Math.min(0, Math.max(sw - worldW, sw / 2 - px))

    this.worldContainer.y = worldH <= sh
      ? (sh - worldH) / 2
      : Math.min(0, Math.max(sh - worldH, sh / 2 - py))
  }

  destroy() {
    this.removeOverlay()
    if (this.ticker) this.app.ticker.remove(this.ticker)
    window.removeEventListener('keydown', this.onKey)
    window.removeEventListener('keyup', this.onKey)
    this.app.stage.removeChild(this.worldContainer)
    this.worldContainer.destroy({ children: true })
  }
}
