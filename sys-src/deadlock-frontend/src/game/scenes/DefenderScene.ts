import { Application, Container, Graphics } from 'pixi.js'
import type {
  TileMapData,
  ReplayData,
  ReplayFrame,
  CharacterAction,
  DefenderReplayData,
  ArrowPlacement,
  TrapPlacement,
  ObstaclePlacement,
} from '../types'
import {
  TILE_SIZE,
  PLAYER_W,
  PLAYER_H,
  ARROW_SPEED,
  ARROW_W,
  ARROW_H,
} from '../types'
import { TileMap } from '../maps/TileMap'
import { applyMovement, createMovementState } from '../physics/Movement'
import type { MovementState } from '../physics/Movement'
import { PlayerSprite } from '../player/PlayerSprite'
import {
  createWeaponState,
  selectWeapon,
  consumeWeapon,
  canPlace,
} from '../defender/weapon-selection'
import type { WeaponState } from '../defender/weapon-selection'
import type { LivesState } from '../defender/lives'
import {
  isValidPlacement,
  collectOccupied,
  pixelToTile,
  defenderArrowSpawnTile,
} from '../defender/placement'
import { intersectsTrap } from '../defender/trap'
import { intersectsObstacle, obstacleHitbox } from '../defender/obstacle'
import { drawTrapGraphic, drawObstacleGraphic } from '../defender/sprites'

function getAction(s: MovementState): CharacterAction {
  if (s.dashing)               return 'dash'
  if (!s.onGround && s.vy < 0) return 'jump'
  if (!s.onGround)             return 'fall'
  if (s.vx !== 0)              return 'run'
  return 'idle'
}

interface ActiveArrow {
  x: number
  y: number
  vx: number
  vy: number
  graphic: Graphics
}

interface TrapEntity {
  placement: TrapPlacement
  graphic: Graphics
}

interface ObstacleEntity {
  placement: ObstaclePlacement
  graphic: Graphics
}

// Sekunden ohne neue Treffer nach jedem Treffer — verhindert, dass eine persistente Falle
// in zwei aufeinander folgenden Frames mehrere Leben abzieht.
const HIT_INVULN_SECONDS = 0.5

export interface DefenderHudUpdate {
  weapons: WeaponState
  lives: LivesState
}

export interface HitResult {
  lives: LivesState
  eliminated: boolean
}

export class DefenderScene {
  private app: Application
  private mapData: TileMapData
  private replay: ReplayData
  private onComplete: (defReplay: DefenderReplayData, defenderWon: boolean) => void
  private onHudUpdate?: (s: DefenderHudUpdate) => void
  private recordHit: () => HitResult

  private worldContainer = new Container()
  private tileMap!: TileMap

  private attackerSprite!: PlayerSprite
  private attackerDebug = new Graphics()
  private replayElapsed = 0
  private ghostFrame = { x: 0, y: 0, facing: 1 as 1 | -1 }

  private defenderSprite!: PlayerSprite
  private defenderDebug = new Graphics()
  private defMovState = createMovementState(0, 0)
  private input = { left: false, right: false, jump: false, dash: false }

  private defElapsed = 0
  private defFrames: ReplayFrame[] = []

  // Aufzeichnung der Platzierungen für das Replay (US2 + US5)
  private arrowPlacements: ArrowPlacement[] = []
  private trapPlacements: TrapPlacement[] = []
  private obstaclePlacements: ObstaclePlacement[] = []

  // Laufzeit-Entitäten
  private activeArrows: ActiveArrow[] = []
  private traps: TrapEntity[] = []
  private obstacles: ObstacleEntity[] = []

  // US2: Auswahl + Vorrat. Lives leben jetzt im GameEngine-Pool (match-wide).
  private weapons: WeaponState = createWeaponState()
  private lives: LivesState
  private invulnTimer = 0

  private finished = false
  private ticker: ((t: { deltaMS: number }) => void) | null = null

  constructor(
    app: Application,
    mapData: TileMapData,
    replay: ReplayData,
    initialLives: LivesState,
    recordHit: () => HitResult,
    onComplete: (defReplay: DefenderReplayData, defenderWon: boolean) => void,
    onHudUpdate?: (s: DefenderHudUpdate) => void,
  ) {
    this.app = app
    this.mapData = mapData
    this.replay = replay
    this.lives = initialLives
    this.recordHit = recordHit
    this.onComplete = onComplete
    this.onHudUpdate = onHudUpdate
  }

  mount() {
    this.app.stage.addChild(this.worldContainer)

    this.tileMap = new TileMap(this.mapData)
    this.worldContainer.addChild(this.tileMap.container)

    this.attackerSprite = new PlayerSprite('violet')
    this.attackerSprite.container.alpha = 0.45
    this.worldContainer.addChild(this.attackerSprite.container)
    this.worldContainer.addChild(this.attackerDebug)

    const defStart = this.tileMap.goalPosition
    this.defMovState = createMovementState(defStart.x, defStart.y)
    this.defenderSprite = new PlayerSprite('teal')
    this.defenderSprite.container.x = defStart.x + PLAYER_W / 2
    this.defenderSprite.container.y = defStart.y
    this.worldContainer.addChild(this.defenderSprite.container)
    this.worldContainer.addChild(this.defenderDebug)

    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keyup', this.onKey)
    this.app.canvas.addEventListener('click', this.onCanvasClick)

    this.ticker = (t) => this.update(t.deltaMS / 1000, t.deltaMS)
    this.app.ticker.add(this.ticker)

    this.emitHud()
  }

  private onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown'
    if (e.code === 'KeyA' || e.code === 'ArrowLeft')  this.input.left  = down
    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.input.right = down
    if (e.code === 'Space' || e.code === 'KeyW')      this.input.jump  = down
    if (e.code === 'ShiftLeft')                       this.input.dash  = down

    if (down && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')) {
      const key = e.code === 'Digit1' ? '1' : e.code === 'Digit2' ? '2' : '3'
      this.applySelection(key)
    }
  }

  /** UI-Klick auf einen Waffen-Button: gleiche Logik wie der Hotkey. */
  selectWeaponInput(input: string) {
    this.applySelection(input)
  }

  private applySelection(input: string) {
    const prev = this.weapons
    this.weapons = selectWeapon(this.weapons, input)
    if (this.weapons !== prev) this.emitHud()
  }

  private onCanvasClick = (e: MouseEvent) => {
    if (this.finished) return
    if (!canPlace(this.weapons)) return

    if (this.weapons.selected === 'arrow') {
      // Pfeil fliegt immer aus der Tile, in der der Verteidiger gerade steht —
      // Klick-Position ist nur der Auslöser, keine Tile-Auswahl.
      const { tileX, tileY } = defenderArrowSpawnTile(this.defMovState.x, this.defMovState.y)
      this.placeArrow(tileX, tileY)
    } else {
      // Falle / Block: Tile aus Klick-Position, nur leere AIR-Tiles ohne Überlappung.
      const worldClickX = e.clientX - this.worldContainer.x
      const worldClickY = e.clientY - this.worldContainer.y
      const { tileX, tileY } = pixelToTile(worldClickX, worldClickY, TILE_SIZE)
      const occupied = collectOccupied([
        ...this.trapPlacements.map((p) => ({ kind: 'trap' as const, ...p })),
        ...this.obstaclePlacements.map((p) => ({ kind: 'obstacle' as const, ...p })),
      ])
      if (!isValidPlacement(this.mapData, tileX, tileY, occupied)) return

      if (this.weapons.selected === 'trap') this.placeTrap(tileX, tileY)
      else                                  this.placeObstacle(tileX, tileY)
    }

    this.weapons = consumeWeapon(this.weapons, this.weapons.selected)
    this.emitHud()
  }

  private placeArrow(tileX: number, tileY: number) {
    const direction = this.defMovState.facing
    const placement: ArrowPlacement = {
      timestamp: this.defElapsed,
      tileX,
      tileY,
      direction,
    }
    this.arrowPlacements.push(placement)

    const startX = tileX * TILE_SIZE + TILE_SIZE / 2
    const startY = tileY * TILE_SIZE + TILE_SIZE / 2
    const graphic = new Graphics()
    graphic.rect(0, 0, ARROW_W, ARROW_H).fill(0xFFCC00)
    graphic.rect(0, 0, ARROW_W, ARROW_H).stroke({ color: 0xFF8800, width: 1 })
    graphic.pivot.set(ARROW_W / 2, ARROW_H / 2)
    graphic.x = startX
    graphic.y = startY
    this.worldContainer.addChild(graphic)
    this.activeArrows.push({ x: startX, y: startY, vx: direction * ARROW_SPEED, vy: 0, graphic })
  }

  private placeTrap(tileX: number, tileY: number) {
    const placement: TrapPlacement = { timestamp: this.defElapsed, tileX, tileY }
    this.trapPlacements.push(placement)
    const graphic = drawTrapGraphic(tileX, tileY)
    this.worldContainer.addChild(graphic)
    this.traps.push({ placement, graphic })
  }

  private placeObstacle(tileX: number, tileY: number) {
    const placement: ObstaclePlacement = { timestamp: this.defElapsed, tileX, tileY }
    this.obstaclePlacements.push(placement)
    const graphic = drawObstacleGraphic()
    graphic.x = tileX * TILE_SIZE
    graphic.y = tileY * TILE_SIZE
    this.worldContainer.addChild(graphic)
    this.obstacles.push({ placement, graphic })
  }

  private update(dt: number, deltaMS: number) {
    this.replayElapsed += deltaMS
    this.defElapsed += deltaMS
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt)

    this.ghostFrame = this.interpolate(this.replayElapsed)
    this.attackerSprite.container.x = this.ghostFrame.x + PLAYER_W / 2
    this.attackerSprite.container.y = this.ghostFrame.y
    this.attackerSprite.update(this.ghostFrame.facing)
    this.attackerDebug.clear()
      .rect(this.ghostFrame.x, this.ghostFrame.y, PLAYER_W, PLAYER_H)
      .stroke({ color: 0x7F77DD, width: 2, alpha: 0.5 })

    this.defMovState = applyMovement(
      this.defMovState, this.input, dt,
      (tx, ty) => this.tileMap.isSolid(tx, ty),
      (tx, ty) => this.tileMap.isPlatform(tx, ty),
    )
    this.defenderSprite.container.x = this.defMovState.x + PLAYER_W / 2
    this.defenderSprite.container.y = this.defMovState.y
    this.defenderSprite.update(this.defMovState.facing)
    this.defenderDebug.clear()
      .rect(this.defMovState.x, this.defMovState.y, PLAYER_W, PLAYER_H)
      .stroke({ color: 0x00ff00, width: 2 })

    this.defFrames.push({
      timestamp: this.defElapsed,
      x: this.defMovState.x,
      y: this.defMovState.y,
      facing: this.defMovState.facing,
      action: getAction(this.defMovState),
    })

    this.updateArrows(dt)
    this.updateObstacleGraphics()
    this.checkPersistentCollisions()

    this.updateCamera(this.ghostFrame.x, this.ghostFrame.y)

    if (!this.finished && this.replayElapsed >= this.replay.duration) {
      this.finish(false)
    }
  }

  private updateArrows(dt: number) {
    const worldW = this.mapData.width  * TILE_SIZE
    const worldH = this.mapData.height * TILE_SIZE

    this.activeArrows = this.activeArrows.filter((arrow) => {
      arrow.x += arrow.vx * dt
      arrow.y += arrow.vy * dt
      arrow.graphic.x = arrow.x
      arrow.graphic.y = arrow.y

      const tileX = Math.floor(arrow.x / TILE_SIZE)
      const tileY = Math.floor(arrow.y / TILE_SIZE)
      if (this.tileMap.isSolid(tileX, tileY)) {
        this.removeArrowGraphic(arrow); return false
      }
      if (arrow.x < 0 || arrow.x > worldW || arrow.y < 0 || arrow.y > worldH) {
        this.removeArrowGraphic(arrow); return false
      }

      if (this.aabbHitsGhost(arrow.x - ARROW_W / 2, arrow.y - ARROW_H / 2, ARROW_W, ARROW_H)) {
        this.removeArrowGraphic(arrow)
        this.applyGhostHit()
        return false
      }
      return true
    })
  }

  // Obstacles werden per Sinus-Easing animiert; Grafik nur neu positionieren.
  private updateObstacleGraphics() {
    for (const ob of this.obstacles) {
      const box = obstacleHitbox(ob.placement, this.defElapsed)
      if (!box) continue
      ob.graphic.x = box.x
      ob.graphic.y = box.y
    }
  }

  // Trap-Tiles + Obstacles werden jeden Frame gegen den Ghost geprüft (multi-hit mit Invuln-Cooldown).
  private checkPersistentCollisions() {
    if (this.invulnTimer > 0) return

    for (const t of this.traps) {
      if (intersectsTrap(t.placement, this.ghostFrame.x, this.ghostFrame.y)) {
        this.applyGhostHit()
        return
      }
    }
    for (const ob of this.obstacles) {
      if (intersectsObstacle(ob.placement, this.ghostFrame.x, this.ghostFrame.y, this.defElapsed)) {
        this.applyGhostHit()
        return
      }
    }
  }

  private aabbHitsGhost(x: number, y: number, w: number, h: number): boolean {
    return (
      x < this.ghostFrame.x + PLAYER_W &&
      x + w > this.ghostFrame.x &&
      y < this.ghostFrame.y + PLAYER_H &&
      y + h > this.ghostFrame.y
    )
  }

  private applyGhostHit() {
    if (this.finished) return
    const result = this.recordHit()
    this.lives = result.lives
    this.invulnTimer = HIT_INVULN_SECONDS
    this.emitHud()
    if (result.eliminated) this.finish(true)
  }

  private removeArrowGraphic(arrow: ActiveArrow) {
    this.worldContainer.removeChild(arrow.graphic)
    arrow.graphic.destroy()
  }

  private finish(defenderWon: boolean) {
    if (this.finished) return
    this.finished = true
    const defReplay: DefenderReplayData = {
      frames: this.defFrames,
      arrowPlacements: this.arrowPlacements,
      traps: this.trapPlacements,
      obstacles: this.obstaclePlacements,
      mapId: this.mapData.id,
      duration: this.defElapsed,
    }
    this.onComplete(defReplay, defenderWon)
  }

  private emitHud() {
    this.onHudUpdate?.({ weapons: this.weapons, lives: this.lives })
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
    for (const arrow of this.activeArrows) arrow.graphic.destroy()
    this.activeArrows = []
    this.app.stage.removeChild(this.worldContainer)
    this.worldContainer.destroy({ children: true })
  }
}

