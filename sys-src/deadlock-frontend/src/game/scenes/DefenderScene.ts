import { Application, Container, Graphics } from 'pixi.js'
import type { TileMapData, ReplayData, ReplayFrame, CharacterAction, DefenderReplayData, ArrowShot } from '../types'
import { TILE_SIZE, PLAYER_W, PLAYER_H, ARROW_SPEED, ARROW_COUNT, ARROW_W, ARROW_H } from '../types'
import { TileMap } from '../maps/TileMap'
import { applyMovement, createMovementState } from '../physics/Movement'
import type { MovementState } from '../physics/Movement'
import { PlayerSprite } from '../player/PlayerSprite'

function getAction(s: MovementState): CharacterAction {
  if (s.dashing)               return 'dash'
  if (!s.onGround && s.vy < 0) return 'jump'
  if (!s.onGround)             return 'fall'
  if (s.vx !== 0)              return 'run'
  return 'idle'
}

// Ein aktiver Pfeil: Position, Geschwindigkeitsvektor und seine Debug-Grafik
interface Arrow {
  x: number
  y: number
  vx: number
  vy: number
  graphic: Graphics
}

export class DefenderScene {
  private app: Application
  private mapData: TileMapData
  private replay: ReplayData
  private onComplete: (defReplay: DefenderReplayData, defenderWon: boolean) => void

  private worldContainer = new Container()
  private tileMap!: TileMap

  // Angreifer-Ghost (Replay, violet, halbtransparent)
  private attackerSprite!: PlayerSprite
  private attackerDebug = new Graphics()
  private replayElapsed = 0
  private ghostFrame = { x: 0, y: 0, facing: 1 as 1 | -1 }

  // Verteidiger (steuerbar, teal)
  private defenderSprite!: PlayerSprite
  private defenderDebug = new Graphics()
  private defMovState = createMovementState(0, 0)
  private input = { left: false, right: false, jump: false, dash: false }

  // Verteidiger-Replay aufzeichnen
  private defElapsed = 0
  private defFrames: ReplayFrame[] = []
  private shotLog: ArrowShot[] = []

  // Bogen: aktive Pfeile + verbleibende Munition
  private arrows: Arrow[] = []
  private arrowsLeft = ARROW_COUNT

  private finished = false
  private ticker: ((t: { deltaMS: number }) => void) | null = null

  private onLiveFrame: ((x: number, y: number, facing: 1 | -1) => void) | undefined
  private onLiveShot: ((startX: number, startY: number, vx: number, vy: number) => void) | undefined
  private liveTimer = 0
  private readonly LIVE_INTERVAL = 50  // ms — ~20 fps stream rate

  constructor(
    app: Application,
    mapData: TileMapData,
    replay: ReplayData,
    onComplete: (defReplay: DefenderReplayData, defenderWon: boolean) => void,
    onLiveFrame?: (x: number, y: number, facing: 1 | -1) => void,
    onLiveShot?: (startX: number, startY: number, vx: number, vy: number) => void,
  ) {
    this.app = app
    this.mapData = mapData
    this.replay = replay
    this.onComplete = onComplete
    this.onLiveFrame = onLiveFrame
    this.onLiveShot = onLiveShot
  }

  mount() {
    this.app.stage.addChild(this.worldContainer)

    this.tileMap = new TileMap(this.mapData)
    this.worldContainer.addChild(this.tileMap.container)

    // Angreifer-Ghost: violet, halbtransparent damit er als Replay erkennbar ist
    this.attackerSprite = new PlayerSprite('violet')
    this.attackerSprite.container.alpha = 0.45
    this.worldContainer.addChild(this.attackerSprite.container)
    this.worldContainer.addChild(this.attackerDebug)

    // Verteidiger startet am Zielfeld (schützt das Ziel)
    const defStart = this.tileMap.goalPosition
    this.defMovState = createMovementState(defStart.x, defStart.y)
    this.defenderSprite = new PlayerSprite('teal')
    this.defenderSprite.container.x = defStart.x + PLAYER_W / 2
    this.defenderSprite.container.y = defStart.y
    this.worldContainer.addChild(this.defenderSprite.container)
    this.worldContainer.addChild(this.defenderDebug)

    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keyup', this.onKey)
    // Linksklick = Pfeil abfeuern
    this.app.canvas.addEventListener('click', this.onCanvasClick)

    this.ticker = (t) => this.update(t.deltaMS / 1000, t.deltaMS)
    this.app.ticker.add(this.ticker)
  }

  private onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown'
    if (e.code === 'KeyA' || e.code === 'ArrowLeft')  this.input.left  = down
    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.input.right = down
    if (e.code === 'Space' || e.code === 'KeyW')      this.input.jump  = down
    if (e.code === 'ShiftLeft')                        this.input.dash  = down
    // J = Pfeil in Blickrichtung des Verteidigers abfeuern
    if (e.code === 'KeyJ' && down) this.shootInFacingDirection()
  }

  // J-Taste: Pfeil horizontal in Blickrichtung des Verteidigers abfeuern
  private shootInFacingDirection() {
    this.spawnArrow(
      this.defMovState.x + PLAYER_W / 2,
      this.defMovState.y + PLAYER_H / 2,
      this.defMovState.facing * ARROW_SPEED,
      0,
    )
  }

  // Linksklick: Pfeil vom Verteidiger in Richtung Mausklick abfeuern
  private onCanvasClick = (e: MouseEvent) => {
    if (this.finished || this.arrowsLeft <= 0) return

    const worldClickX = e.clientX - this.worldContainer.x
    const worldClickY = e.clientY - this.worldContainer.y

    const startX = this.defMovState.x + PLAYER_W / 2
    const startY = this.defMovState.y + PLAYER_H / 2

    const dx = worldClickX - startX
    const dy = worldClickY - startY
    const len = Math.hypot(dx, dy)
    if (len === 0) return

    this.spawnArrow(startX, startY, (dx / len) * ARROW_SPEED, (dy / len) * ARROW_SPEED)
  }

  private spawnArrow(startX: number, startY: number, vx: number, vy: number) {
    if (this.finished || this.arrowsLeft <= 0) return

    // Schuss für Replay aufzeichnen + live streamen
    this.shotLog.push({ timestamp: this.defElapsed, startX, startY, vx, vy })
    this.onLiveShot?.(startX, startY, vx, vy)

    // Pfeil-Grafik: gelbes Rechteck als Platzhalter für das spätere Sprite
    const graphic = new Graphics()
    graphic.rect(0, 0, ARROW_W, ARROW_H).fill(0xFFCC00)
    graphic.rect(0, 0, ARROW_W, ARROW_H).stroke({ color: 0xFF8800, width: 1 })
    // Pivot in der Mitte damit spätere Rotation einfacher ist
    graphic.pivot.set(ARROW_W / 2, ARROW_H / 2)
    graphic.x = startX
    graphic.y = startY
    this.worldContainer.addChild(graphic)

    this.arrows.push({ x: startX, y: startY, vx, vy, graphic })
    this.arrowsLeft--
  }

  private update(dt: number, deltaMS: number) {
    this.replayElapsed += deltaMS
    this.defElapsed += deltaMS

    // — Angreifer-Ghost aus Replay positionieren —
    this.ghostFrame = this.interpolate(this.replayElapsed)
    this.attackerSprite.container.x = this.ghostFrame.x + PLAYER_W / 2
    this.attackerSprite.container.y = this.ghostFrame.y
    this.attackerSprite.update(this.ghostFrame.facing)
    // Ghost-Hitbox: lila Umriss
    this.attackerDebug.clear()
      .rect(this.ghostFrame.x, this.ghostFrame.y, PLAYER_W, PLAYER_H)
      .stroke({ color: 0x7F77DD, width: 2, alpha: 0.5 })

    // — Verteidiger-Physik —
    this.defMovState = applyMovement(
      this.defMovState, this.input, dt,
      (tx, ty) => this.tileMap.isSolid(tx, ty),
      (tx, ty) => this.tileMap.isPlatform(tx, ty),
    )
    this.defenderSprite.container.x = this.defMovState.x + PLAYER_W / 2
    this.defenderSprite.container.y = this.defMovState.y
    this.defenderSprite.update(this.defMovState.facing)
    // Verteidiger-Hitbox: grüner Umriss
    this.defenderDebug.clear()
      .rect(this.defMovState.x, this.defMovState.y, PLAYER_W, PLAYER_H)
      .stroke({ color: 0x00ff00, width: 2 })

    // Verteidiger-Frame aufzeichnen
    this.defFrames.push({
      timestamp: this.defElapsed,
      x: this.defMovState.x,
      y: this.defMovState.y,
      facing: this.defMovState.facing,
      action: getAction(this.defMovState),
    })

    this.liveTimer += deltaMS
    if (this.liveTimer >= this.LIVE_INTERVAL && this.onLiveFrame) {
      this.onLiveFrame(this.defMovState.x, this.defMovState.y, this.defMovState.facing)
      this.liveTimer = 0
    }

    // — Pfeile bewegen + Kollision prüfen —
    this.updateArrows(dt)

    // Kamera folgt dem Ghost — der Verteidiger muss dem Angreifer nachlaufen
    this.updateCamera(this.ghostFrame.x, this.ghostFrame.y)

    // Replay vollständig abgespielt → Angreifer hat das Ziel erreicht
    if (this.replayElapsed >= this.replay.duration) {
      this.finish(false)
    }
  }

  private updateArrows(dt: number) {
    const worldW = this.mapData.width  * TILE_SIZE
    const worldH = this.mapData.height * TILE_SIZE

    this.arrows = this.arrows.filter((arrow) => {
      arrow.x += arrow.vx * dt
      arrow.y += arrow.vy * dt
      arrow.graphic.x = arrow.x
      arrow.graphic.y = arrow.y

      // Pfeil trifft eine solide Kachel → entfernen
      const tileX = Math.floor(arrow.x / TILE_SIZE)
      const tileY = Math.floor(arrow.y / TILE_SIZE)
      if (this.tileMap.isSolid(tileX, tileY)) {
        this.removeArrowGraphic(arrow)
        return false
      }

      // Pfeil außerhalb der Welt → entfernen
      if (arrow.x < 0 || arrow.x > worldW || arrow.y < 0 || arrow.y > worldH) {
        this.removeArrowGraphic(arrow)
        return false
      }

      // AABB-Kollision Pfeil ↔ Angreifer-Hitbox
      const aLeft   = arrow.x - ARROW_W / 2
      const aTop    = arrow.y - ARROW_H / 2
      const aRight  = aLeft + ARROW_W
      const aBottom = aTop  + ARROW_H

      const gLeft   = this.ghostFrame.x
      const gTop    = this.ghostFrame.y
      const gRight  = gLeft + PLAYER_W
      const gBottom = gTop  + PLAYER_H

      if (aLeft < gRight && aRight > gLeft && aTop < gBottom && aBottom > gTop) {
        // Treffer: Ghost einfrieren, Phase beenden
        this.removeArrowGraphic(arrow)
        this.finish(true)
        return false
      }

      return true
    })
  }

  private removeArrowGraphic(arrow: Arrow) {
    this.worldContainer.removeChild(arrow.graphic)
    arrow.graphic.destroy()
  }

  private finish(defenderWon: boolean) {
    if (this.finished) return
    this.finished = true
    const defReplay: DefenderReplayData = {
      frames: this.defFrames,
      arrows: this.shotLog,
      mapId: this.mapData.id,
      duration: this.defElapsed,
    }
    this.onComplete(defReplay, defenderWon)
  }

  private interpolate(ms: number): { x: number; y: number; facing: 1 | -1 } {
    const frames = this.replay.frames
    if (!frames.length) return { x: 0, y: 0, facing: 1 }
    if (ms >= frames[frames.length - 1].timestamp) return frames[frames.length - 1]

    for (let i = 1; i < frames.length; i++) {
      if (frames[i].timestamp >= ms) {
        const prev = frames[i - 1]
        const next = frames[i]
        const span = next.timestamp - prev.timestamp
        const t = span > 0 ? (ms - prev.timestamp) / span : 0
        return {
          x: prev.x + (next.x - prev.x) * t,
          y: prev.y + (next.y - prev.y) * t,
          facing: next.facing,
        }
      }
    }

    return frames[0]
  }

  private updateCamera(x: number, y: number) {
    const worldW = this.mapData.width  * TILE_SIZE
    const worldH = this.mapData.height * TILE_SIZE
    const sw = this.app.screen.width
    const sh = this.app.screen.height

    const px = x + TILE_SIZE * 0.5
    const py = y + TILE_SIZE * 0.5

    this.worldContainer.x = worldW <= sw
      ? (sw - worldW) / 2
      : Math.min(0, Math.max(sw - worldW, sw / 2 - px))

    this.worldContainer.y = worldH <= sh
      ? (sh - worldH) / 2
      : Math.min(0, Math.max(sh - worldH, sh / 2 - py))
  }

  destroy() {
    if (this.ticker) this.app.ticker.remove(this.ticker)
    window.removeEventListener('keydown', this.onKey)
    window.removeEventListener('keyup', this.onKey)
    this.app.canvas.removeEventListener('click', this.onCanvasClick)
    for (const arrow of this.arrows) arrow.graphic.destroy()
    this.arrows = []
    this.app.stage.removeChild(this.worldContainer)
    this.worldContainer.destroy({ children: true })
  }
}
