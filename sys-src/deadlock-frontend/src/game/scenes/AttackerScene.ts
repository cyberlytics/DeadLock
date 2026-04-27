import { Application, Graphics } from 'pixi.js'
import type { ReplayData, TileMapData } from '../types'
import { TILE_SIZE, PHASE_TIME_LIMIT } from '../types'
import { TileMap } from '../maps/TileMap'
import { ReplayRecorder } from '../replay/ReplayRecorder'
import { applyMovement, createMovementState } from '../physics/Movement'

export class AttackerScene {
  private app: Application
  private mapData: TileMapData
  private tileMap!: TileMap
  private recorder = new ReplayRecorder()
  private onCompleteCb: ((replay: ReplayData) => void) | null = null
  private charSprite!: Graphics
  private movState = createMovementState(0, 0)
  private input = { left: false, right: false, jump: false, dash: false }
  private elapsed = 0
  private ticker: ((dt: { deltaTime: number }) => void) | null = null

  constructor(app: Application, mapData: TileMapData) {
    this.app = app
    this.mapData = mapData
  }

  onComplete(cb: (replay: ReplayData) => void) {
    this.onCompleteCb = cb
  }

  mount() {
    this.tileMap = new TileMap(this.mapData)
    this.app.stage.addChild(this.tileMap.container)

    const start = this.tileMap.startPosition
    this.movState = createMovementState(start.x, start.y)

    this.charSprite = new Graphics().rect(0, 0, TILE_SIZE * 0.8, TILE_SIZE).fill(0xff4444)
    this.app.stage.addChild(this.charSprite)

    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keyup', this.onKey)

    this.recorder.start()
    this.ticker = ({ deltaTime }) => this.update(deltaTime / 60)
    this.app.ticker.add(this.ticker)
  }

  private onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown'
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.input.left = down
    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.input.right = down
    if (e.code === 'Space' || e.code === 'KeyW') this.input.jump = down
    if (e.code === 'ShiftLeft') this.input.dash = down
  }

  private update(dt: number) {
    this.elapsed += dt
    this.movState = applyMovement(this.movState, this.input, dt, (tx, ty) => this.tileMap.isSolid(tx, ty))

    const action = this.movState.dashing ? 'dash'
      : !this.movState.onGround ? (this.movState.vy < 0 ? 'jump' : 'fall')
      : (this.movState.vx !== 0 ? 'run' : 'idle')

    this.recorder.record(this.movState.x, this.movState.y, action)
    this.charSprite.x = this.movState.x
    this.charSprite.y = this.movState.y

    const goal = this.tileMap.goalPosition
    const reachedGoal =
      Math.abs(this.movState.x - goal.x) < TILE_SIZE &&
      Math.abs(this.movState.y - goal.y) < TILE_SIZE

    if (reachedGoal || this.elapsed >= PHASE_TIME_LIMIT) {
      this.finish()
    }
  }

  private finish() {
    if (this.ticker) this.app.ticker.remove(this.ticker)
    window.removeEventListener('keydown', this.onKey)
    window.removeEventListener('keyup', this.onKey)
    const replay = this.recorder.stop(this.mapData.id)
    this.onCompleteCb?.(replay)
  }
}
