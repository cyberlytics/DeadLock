import { Application, Container } from 'pixi.js'
import type { ReplayData, TileMapData } from '../types'
import { TILE_SIZE, PHASE_TIME_LIMIT } from '../types'
import { TileMap } from '../maps/TileMap'
import { ReplayRecorder } from '../replay/ReplayRecorder'
import { applyMovement, createMovementState } from '../physics/Movement'
import { PlayerSprite } from '../player/PlayerSprite'

export class AttackerScene {
  private app: Application
  private mapData: TileMapData
  private tileMap!: TileMap
  private recorder = new ReplayRecorder()
  private onCompleteCb: ((replay: ReplayData) => void) | null = null
  private player!: PlayerSprite
  private worldContainer = new Container()
  private movState = createMovementState(0, 0)
  private input = { left: false, right: false, jump: false, dash: false }
  private elapsed = 0
  private ticker: ((ticker: { deltaMS: number }) => void) | null = null

  constructor(app: Application, mapData: TileMapData) {
    this.app = app
    this.mapData = mapData
  }

  onComplete(cb: (replay: ReplayData) => void) {
    this.onCompleteCb = cb
  }

  mount() {
    this.app.stage.addChild(this.worldContainer)

    this.tileMap = new TileMap(this.mapData)
    this.worldContainer.addChild(this.tileMap.container)

    const start = this.tileMap.startPosition
    this.movState = createMovementState(start.x, start.y)

    this.player = new PlayerSprite('violet')
    this.player.container.x = start.x + 32  // offset by pivot so left edge = movState.x
    this.player.container.y = start.y
    this.worldContainer.addChild(this.player.container)

    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keyup', this.onKey)

    this.recorder.start()
    this.ticker = (ticker) => this.update(ticker.deltaMS / 1000)
    this.app.ticker.add(this.ticker)
  }

  private onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown'
    if (e.code === 'KeyA' || e.code === 'ArrowLeft')  this.input.left  = down
    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.input.right = down
    if (e.code === 'Space' || e.code === 'KeyW')      this.input.jump  = down
    if (e.code === 'ShiftLeft')                        this.input.dash  = down
  }

  private update(dt: number) {
    this.elapsed += dt
    this.movState = applyMovement(this.movState, this.input, dt, (tx, ty) => this.tileMap.isSolid(tx, ty))

    const action = this.movState.dashing    ? 'dash'
      : !this.movState.onGround             ? (this.movState.vy < 0 ? 'jump' : 'fall')
      : (this.movState.vx !== 0 ? 'run' : 'idle')

    this.recorder.record(this.movState.x, this.movState.y, action)

    // Update sprite
    this.player.container.x = this.movState.x + 32
    this.player.container.y = this.movState.y
    this.player.update(dt, action, this.movState.facing)

    // Scroll world to follow player
    this.updateCamera()

    const goal = this.tileMap.goalPosition
    const reached =
      Math.abs(this.movState.x - goal.x) < TILE_SIZE &&
      Math.abs(this.movState.y - goal.y) < TILE_SIZE

    if (reached || this.elapsed >= PHASE_TIME_LIMIT) {
      this.finish()
    }
  }

  private updateCamera() {
    const worldW = this.mapData.width  * TILE_SIZE
    const worldH = this.mapData.height * TILE_SIZE
    const sw = this.app.screen.width
    const sh = this.app.screen.height

    // Center of the player in world space
    const px = this.movState.x + TILE_SIZE * 0.5
    const py = this.movState.y + TILE_SIZE * 0.5

    this.worldContainer.x = worldW <= sw
      ? (sw - worldW) / 2
      : Math.min(0, Math.max(sw - worldW, sw / 2 - px))

    this.worldContainer.y = worldH <= sh
      ? (sh - worldH) / 2
      : Math.min(0, Math.max(sh - worldH, sh / 2 - py))
  }

  private finish() {
    if (this.ticker) this.app.ticker.remove(this.ticker)
    window.removeEventListener('keydown', this.onKey)
    window.removeEventListener('keyup', this.onKey)
    const replay = this.recorder.stop(this.mapData.id)
    this.onCompleteCb?.(replay)
  }
}
