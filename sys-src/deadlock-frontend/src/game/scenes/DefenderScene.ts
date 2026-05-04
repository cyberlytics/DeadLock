import { Application, Container, Graphics } from 'pixi.js'
import type { TileMapData, ReplayData, ReplayFrame } from '../types'
import { TILE_SIZE, PLAYER_W, PLAYER_H } from '../types'
import { TileMap } from '../maps/TileMap'
import { applyMovement, createMovementState } from '../physics/Movement'
import { PlayerSprite } from '../player/PlayerSprite'

export class DefenderScene {
  private app: Application
  private mapData: TileMapData
  private replay: ReplayData
  private onComplete: () => void

  private worldContainer = new Container()
  private tileMap!: TileMap

  // Angreifer-Ghost (Replay, violet, halbtransparent)
  private attackerSprite!: PlayerSprite
  private attackerDebug = new Graphics()
  private replayElapsed = 0  // ms

  // Verteidiger (steuerbar, teal)
  private defenderSprite!: PlayerSprite
  private defenderDebug = new Graphics()
  private defMovState = createMovementState(0, 0)
  private input = { left: false, right: false, jump: false, dash: false }

  private ticker: ((t: { deltaMS: number }) => void) | null = null

  constructor(
    app: Application,
    mapData: TileMapData,
    replay: ReplayData,
    onComplete: () => void,
  ) {
    this.app = app
    this.mapData = mapData
    this.replay = replay
    this.onComplete = onComplete
  }

  mount() {
    this.app.stage.addChild(this.worldContainer)

    this.tileMap = new TileMap(this.mapData)
    this.worldContainer.addChild(this.tileMap.container)

    // Angreifer-Ghost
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

    this.ticker = (t) => this.update(t.deltaMS / 1000, t.deltaMS)
    this.app.ticker.add(this.ticker)
  }

  private onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown'
    if (e.code === 'KeyA' || e.code === 'ArrowLeft')  this.input.left  = down
    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.input.right = down
    if (e.code === 'Space' || e.code === 'KeyW')      this.input.jump  = down
    if (e.code === 'ShiftLeft')                        this.input.dash  = down
  }

  private update(dt: number, deltaMS: number) {
    this.replayElapsed += deltaMS

    // — Angreifer-Ghost aus Replay positionieren —
    const frame = this.interpolate(this.replayElapsed)
    this.attackerSprite.container.x = frame.x + PLAYER_W / 2
    this.attackerSprite.container.y = frame.y
    this.attackerSprite.update(frame.facing)
    this.attackerDebug.clear()
      .rect(frame.x, frame.y, PLAYER_W, PLAYER_H)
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
    this.defenderDebug.clear()
      .rect(this.defMovState.x, this.defMovState.y, PLAYER_W, PLAYER_H)
      .stroke({ color: 0x00ff00, width: 2 })

    // Kamera folgt dem Verteidiger
    this.updateCamera(this.defMovState.x, this.defMovState.y)

    if (this.replayElapsed >= this.replay.duration) {
      this.onComplete()
    }
  }

  private interpolate(ms: number): Pick<ReplayFrame, 'x' | 'y' | 'facing'> {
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
    this.app.stage.removeChild(this.worldContainer)
    this.worldContainer.destroy({ children: true })
  }
}
