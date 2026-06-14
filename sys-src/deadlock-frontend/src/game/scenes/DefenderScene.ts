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
  EffectEvent,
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
  defenderArrowSpawnTile,
  defenderTrapSpawnTile,
  defenderObstacleAnchorTile,
} from '../defender/placement'
import { obstacleHitbox, obstacleContactSide, obstacleSlammedBetween } from '../defender/obstacle'
import { intersectsTrap } from '../defender/trap'
import { intersectsArrowPlayer } from '../defender/arrow'
import { drawTrapGraphic, drawObstacleGraphic } from '../defender/sprites'
import { computePlacementPreview, previewPulseAlpha } from '../defender/placement-preview'
import type { TileCoord } from '../defender/placement'
import { EffectsLayer } from '../effects/EffectsLayer'
import { computeCameraPosition } from './camera'
import { doubleJumpEffect, arrowSparkEffect, obstacleSlamEffect } from './scene-effects'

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

export interface DefenderHudUpdate {
  weapons: WeaponState
  lives: LivesState
}

/**
 * Verteidiger-Phase: der Geist spielt das Replay ab, der Verteidiger platziert
 * Fallen / Pfeile / Hindernisse für *zukünftige* Angreifer-Phasen (US5 Persistenz).
 *
 * Trifft der Geist während der Phase einen Pfeil oder eine Falle, endet die
 * Phase sofort und es wird in die nächste Angreifer-Phase gewechselt. Der
 * Match-Lebenspool wird dabei *nicht* verändert — Lebensverluste passieren
 * ausschließlich in der AttackerScene gegen den realen Angreifer.
 */
export class DefenderScene {
  private app: Application
  private mapData: TileMapData
  private replay: ReplayData
  private onComplete: (defReplay: DefenderReplayData) => void
  private onHudUpdate?: (s: DefenderHudUpdate) => void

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

  private arrowPlacements: ArrowPlacement[] = []
  private trapPlacements: TrapPlacement[] = []
  private obstaclePlacements: ObstaclePlacement[] = []

  private activeArrows: ActiveArrow[] = []
  private traps: TrapEntity[] = []
  private obstacles: ObstacleEntity[] = []

  private weapons: WeaponState = createWeaponState()
  private previewContainer = new Container()
  private previewKey: string | null = null
  private previewOutline = new Graphics()
  // Match-Pool aus GameEngine — wird hier nur für die HUD-Anzeige gespiegelt,
  // nie verändert (Verteidiger-Phase nimmt keine Treffer entgegen).
  private lives: LivesState

  private finished = false
  private ticker: ((t: { deltaMS: number }) => void) | null = null

  private effects!: EffectsLayer
  private cameraX = 0
  private cameraY = 0
  private prevDefElapsed = 0

  private onLiveFrame: ((x: number, y: number, facing: 1 | -1) => void) | undefined
  private onLiveShot: ((startX: number, startY: number, vx: number, vy: number) => void) | undefined
  private onEffect: ((e: EffectEvent) => void) | undefined
  private liveTimer = 0
  private readonly LIVE_INTERVAL = 50  // ms — ~20 fps stream rate

  constructor(
    app: Application,
    mapData: TileMapData,
    replay: ReplayData,
    matchLives: LivesState,
    onComplete: (defReplay: DefenderReplayData) => void,
    onLiveFrame?: (x: number, y: number, facing: 1 | -1) => void,
    onLiveShot?: (startX: number, startY: number, vx: number, vy: number) => void,
    onHudUpdate?: (s: DefenderHudUpdate) => void,
    onEffect?: (e: EffectEvent) => void,
  ) {
    this.app = app
    this.mapData = mapData
    this.replay = replay
    this.lives = matchLives
    this.onComplete = onComplete
    this.onLiveFrame = onLiveFrame
    this.onLiveShot = onLiveShot
    this.onHudUpdate = onHudUpdate
    this.onEffect = onEffect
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

    this.previewContainer.addChild(this.previewOutline)
    this.worldContainer.addChild(this.previewContainer)

    // Zuletzt hinzugefügt, damit Partikel über allen anderen World-Objekten liegen
    this.effects = new EffectsLayer(this.worldContainer, this.onEffect)

    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keyup', this.onKey)
    this.app.canvas.addEventListener('click', this.onCanvasClick)

    this.ticker = (t) => this.update(t.deltaMS / 1000, t.deltaMS)
    this.app.ticker.add(this.ticker)

    // Kamera-Position vor dem ersten Frame setzen — verhindert Aufblitzen am Ursprung.
    const ghostStart = this.tileMap.startPosition
    this.updateCameraTarget(ghostStart.x, ghostStart.y)
    this.applyCamera()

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

  private onCanvasClick = (_e: MouseEvent) => {
    if (this.finished) return
    if (!canPlace(this.weapons)) return

    if (this.weapons.selected === 'arrow') {
      const { tileX, tileY } = defenderArrowSpawnTile(this.defMovState.x, this.defMovState.y)
      this.placeArrow(tileX, tileY)
    } else if (this.weapons.selected === 'trap') {
      const { tileX, tileY } = defenderTrapSpawnTile(this.defMovState.x, this.defMovState.y)
      if (!isValidPlacement(this.mapData, tileX, tileY, this.collectOccupiedNow(), 'trap')) return
      this.placeTrap(tileX, tileY)
    } else {
      const { tileX, tileY } = defenderObstacleAnchorTile(this.defMovState.x, this.defMovState.y)
      if (!isValidPlacement(this.mapData, tileX, tileY, this.collectOccupiedNow(), 'obstacle')) return
      this.placeObstacle(tileX, tileY)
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
    this.onLiveShot?.(startX, startY, direction * ARROW_SPEED, 0)
    const graphic = new Graphics()
    graphic.rect(0, 0, ARROW_W, ARROW_H).fill(0xFFCC00)
    graphic.rect(0, 0, ARROW_W, ARROW_H).stroke({ color: 0xFF8800, width: 1 })
    graphic.pivot.set(ARROW_W / 2, ARROW_H / 2)
    graphic.x = startX
    graphic.y = startY
    this.worldContainer.addChild(graphic)
    this.activeArrows.push({ x: startX, y: startY, vx: direction * ARROW_SPEED, vy: 0, graphic })
    this.effects.playEffect({ kind: 'muzzle-flash', x: startX, y: startY, direction })
  }

  private placeTrap(tileX: number, tileY: number) {
    const placement: TrapPlacement = { timestamp: this.defElapsed, tileX, tileY }
    this.trapPlacements.push(placement)
    const graphic = drawTrapGraphic(tileX, tileY)
    this.worldContainer.addChild(graphic)
    this.traps.push({ placement, graphic })
    this.effects.playEffect({
      kind: 'placement-dust',
      x: tileX * TILE_SIZE + TILE_SIZE / 2,
      y: tileY * TILE_SIZE + TILE_SIZE,
    })
  }

  private placeObstacle(tileX: number, tileY: number) {
    const placement: ObstaclePlacement = { timestamp: this.defElapsed, tileX, tileY }
    this.obstaclePlacements.push(placement)
    const graphic = drawObstacleGraphic()
    graphic.x = tileX * TILE_SIZE
    graphic.y = tileY * TILE_SIZE
    this.worldContainer.addChild(graphic)
    this.obstacles.push({ placement, graphic })
    this.effects.playEffect({
      kind: 'placement-dust',
      x: tileX * TILE_SIZE + TILE_SIZE / 2,
      y: tileY * TILE_SIZE + TILE_SIZE,
    })
  }

  private update(dt: number, deltaMS: number) {
    // Effekte laufen auch nach Phasenende weiter (sonst frieren Partikel/Shake
    // während End-Overlays ein).
    this.effects.update(deltaMS)

    if (!this.finished) {
      this.replayElapsed += deltaMS
      this.prevDefElapsed = this.defElapsed
      this.defElapsed += deltaMS

      this.ghostFrame = this.interpolate(this.replayElapsed)
      this.attackerSprite.container.x = this.ghostFrame.x + PLAYER_W / 2
      this.attackerSprite.container.y = this.ghostFrame.y
      this.attackerSprite.update(this.ghostFrame.facing)
      this.attackerDebug.clear()
        .rect(this.ghostFrame.x, this.ghostFrame.y, PLAYER_W, PLAYER_H)
        .stroke({ color: 0x7F77DD, width: 2, alpha: 0.5 })

      const prevMov = this.defMovState
      this.defMovState = applyMovement(
        this.defMovState, this.input, dt,
        (tx, ty) => this.tileMap.isSolid(tx, ty),
        (tx, ty) => this.tileMap.isPlatform(tx, ty),
      )
      const djEffect = doubleJumpEffect(prevMov, this.defMovState)
      if (djEffect) this.effects.playEffect(djEffect)
      this.rideObstacleIfOnTop()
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

      this.liveTimer += deltaMS
      if (this.liveTimer >= this.LIVE_INTERVAL && this.onLiveFrame) {
        this.onLiveFrame(this.defMovState.x, this.defMovState.y, this.defMovState.facing)
        this.liveTimer = 0
      }

      this.updateArrows(dt)
      this.updateObstacleGraphics()
      this.updatePreview()

      if (this.ghostHitByTrap()) this.finish()

      // Phase endet, wenn das Angreifer-Replay komplett abgespielt ist
      // oder der Geist vorher von Pfeil/Falle getroffen wurde (siehe updateArrows / ghostHitByTrap).
      if (!this.finished && this.replayElapsed >= this.replay.duration) this.finish()
    }

    // Kamera + Shake-Versatz jeden Frame anwenden — auch nach Phasenende,
    // damit Partikel-Overlays nicht einfrieren.
    this.updateCameraTarget(this.ghostFrame.x, this.ghostFrame.y)
    this.applyCamera()
  }

  private collectOccupiedNow(): TileCoord[] {
    return collectOccupied([
      ...this.trapPlacements.map((p) => ({ kind: 'trap' as const, ...p })),
      ...this.obstaclePlacements.map((p) => ({ kind: 'obstacle' as const, ...p })),
    ])
  }

  /**
   * Halbtransparente Vorschau der gewählten Falle/des Hindernisses am echten
   * Spawn-Tile (folgt dem Verteidiger). Rot getintet, wenn die Platzierung dort
   * ungültig wäre. Graphics werden nur bei Tile-/Waffenwechsel neu gebaut.
   */
  private updatePreview() {
    const p = this.finished
      ? null
      : computePlacementPreview(
          this.weapons,
          this.defMovState.x,
          this.defMovState.y,
          this.mapData,
          this.collectOccupiedNow(),
        )

    if (p === null) {
      this.previewContainer.visible = false
      this.previewKey = null
      return
    }

    const key = `${p.kind}:${p.tileX}:${p.tileY}:${p.valid}`
    if (key !== this.previewKey) {
      this.previewKey = key
      for (const child of this.previewContainer.removeChildren()) {
        if (child !== this.previewOutline) child.destroy()
      }

      const graphic = p.kind === 'trap' ? drawTrapGraphic(p.tileX, p.tileY) : drawObstacleGraphic()
      if (p.kind === 'obstacle') {
        graphic.x = p.tileX * TILE_SIZE
        graphic.y = p.tileY * TILE_SIZE
      }
      graphic.tint = p.valid ? 0xFFFFFF : 0xE24B4A
      this.previewContainer.addChild(graphic)

      this.previewOutline.clear()
        .rect(p.tileX * TILE_SIZE, p.tileY * TILE_SIZE, TILE_SIZE, TILE_SIZE)
        .stroke({ color: p.valid ? 0x7F77DD : 0xE24B4A, width: 2 })
      this.previewContainer.addChild(this.previewOutline)
    }

    this.previewContainer.visible = true
    this.previewContainer.alpha = previewPulseAlpha(this.defElapsed)
  }

  private ghostHitByTrap(): boolean {
    for (const t of this.traps) {
      if (intersectsTrap(t.placement, this.ghostFrame.x, this.ghostFrame.y)) return true
    }
    return false
  }

  /**
   * Spiegelt das Attacker-Verhalten: Steht der Verteidiger auf einem
   * eigenen Block, wird er auf die Oberkante gesnappt und fährt mit dem
   * Block hoch/runter. Crush von unten bleibt folgenlos — die Verteidiger-
   * Phase kennt keinen Schaden am Verteidiger.
   */
  private rideObstacleIfOnTop() {
    for (const ob of this.obstacles) {
      const side = obstacleContactSide(
        ob.placement, this.defMovState.x, this.defMovState.y, this.defElapsed,
      )
      if (side !== 'top') continue
      const box = obstacleHitbox(ob.placement, this.defElapsed)
      if (!box) continue
      this.defMovState = {
        ...this.defMovState,
        y: box.y - PLAYER_H,
        vy: 0,
        onGround: true,
      }
      return
    }
  }

  private updateArrows(dt: number) {
    const worldW = this.mapData.width  * TILE_SIZE
    const worldH = this.mapData.height * TILE_SIZE

    let ghostHit = false
    this.activeArrows = this.activeArrows.filter((arrow) => {
      arrow.x += arrow.vx * dt
      arrow.y += arrow.vy * dt
      arrow.graphic.x = arrow.x
      arrow.graphic.y = arrow.y

      const tileX = Math.floor(arrow.x / TILE_SIZE)
      const tileY = Math.floor(arrow.y / TILE_SIZE)
      if (this.tileMap.isSolid(tileX, tileY)) {
        this.effects.playEffect(arrowSparkEffect(arrow.x, arrow.y, arrow.vx))
        this.removeArrowGraphic(arrow); return false
      }
      if (arrow.x < 0 || arrow.x > worldW || arrow.y < 0 || arrow.y > worldH) {
        this.removeArrowGraphic(arrow); return false
      }
      // Treffer am Geist beendet die Verteidiger-Phase — der Match-Lebenspool
      // bleibt unverändert, denn das hier ist nur ein Replay des Angreifers.
      if (intersectsArrowPlayer(arrow.x, arrow.y, this.ghostFrame.x, this.ghostFrame.y)) {
        this.removeArrowGraphic(arrow)
        ghostHit = true
        return false
      }
      return true
    })

    if (ghostHit && !this.finished) this.finish()
  }

  private updateObstacleGraphics() {
    for (const ob of this.obstacles) {
      const box = obstacleHitbox(ob.placement, this.defElapsed)
      if (!box) continue
      ob.graphic.x = box.x
      ob.graphic.y = box.y
      if (obstacleSlammedBetween(ob.placement, this.prevDefElapsed, this.defElapsed)) {
        this.effects.playEffect(obstacleSlamEffect(box))
      }
    }
  }

  private removeArrowGraphic(arrow: ActiveArrow) {
    this.worldContainer.removeChild(arrow.graphic)
    arrow.graphic.destroy()
  }

  private finish() {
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
    this.onComplete(defReplay)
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

  /** Berechnet die Ziel-Kameraposition (ohne Shake), folgt dem Geist. */
  private updateCameraTarget(x: number, y: number) {
    const pos = computeCameraPosition(
      this.mapData.width  * TILE_SIZE,
      this.mapData.height * TILE_SIZE,
      this.app.screen.width,
      this.app.screen.height,
      x + TILE_SIZE * 0.5,
      y + TILE_SIZE * 0.5,
    )
    this.cameraX = pos.x
    this.cameraY = pos.y
  }

  /** Schreibt Kamera + Shake-Versatz in den worldContainer — läuft auch nach Phasenende. */
  private applyCamera() {
    const off = this.effects.offset()
    this.worldContainer.x = this.cameraX + off.x
    this.worldContainer.y = this.cameraY + off.y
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
