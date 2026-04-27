import { Application, Graphics } from 'pixi.js'
import type { ReplayData, TileMapData } from '../types'
import {
  TILE_SIZE, ARROW_SPEED, BOMB_FUSE, BOMB_RADIUS,
  TRAP_COUNT, ARROW_COUNT, BOMB_COUNT,
} from '../types'
import { TileMap } from '../maps/TileMap'
import { ReplayPlayer } from '../replay/ReplayPlayer'

type Tool = 'bow' | 'trap' | 'bomb'

interface Projectile { sprite: Graphics; vx: number; vy: number }
interface Bomb { sprite: Graphics; timer: number; tx: number; ty: number }
interface Trap { sprite: Graphics; tx: number; ty: number }

export class DefenderScene {
  private app: Application
  private mapData: TileMapData
  private replay: ReplayData
  private tileMap!: TileMap
  private player!: ReplayPlayer
  private ghostSprite!: Graphics
  private onCompleteCb: ((defenderWon: boolean) => void) | null = null
  private activeTool: Tool = 'bow'
  private arrows: Projectile[] = []
  private bombs: Bomb[] = []
  private traps: Trap[] = []
  private ammo = { arrows: ARROW_COUNT, traps: TRAP_COUNT, bombs: BOMB_COUNT }
  private ticker: ((dt: { deltaTime: number }) => void) | null = null
  private replayStarted = false

  constructor(app: Application, mapData: TileMapData, replay: ReplayData) {
    this.app = app
    this.mapData = mapData
    this.replay = replay
  }

  onComplete(cb: (defenderWon: boolean) => void) {
    this.onCompleteCb = cb
  }

  mount() {
    this.tileMap = new TileMap(this.mapData)
    this.app.stage.addChild(this.tileMap.container)

    this.ghostSprite = new Graphics().rect(0, 0, TILE_SIZE * 0.8, TILE_SIZE).fill({ color: 0x4444ff, alpha: 0.5 })
    this.app.stage.addChild(this.ghostSprite)

    this.player = new ReplayPlayer(this.replay)

    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keypress', this.onKeyPress)
    this.app.canvas.addEventListener('click', this.onClick)

    this.ticker = ({ deltaTime }) => this.update(deltaTime / 60)
    this.app.ticker.add(this.ticker)
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.code === 'Space' && !this.replayStarted) {
      this.replayStarted = true
    }
  }

  private onKeyPress = (e: KeyboardEvent) => {
    if (e.key === '1') this.activeTool = 'bow'
    if (e.key === '2') this.activeTool = 'trap'
    if (e.key === '3') this.activeTool = 'bomb'
  }

  private onClick = (e: MouseEvent) => {
    const rect = (this.app.canvas as HTMLCanvasElement).getBoundingClientRect()
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top

    if (this.activeTool === 'bow' && this.ammo.arrows > 0) {
      const dx = mx - this.ghostSprite.x
      const dy = my - this.ghostSprite.y
      const len = Math.hypot(dx, dy)
      const sprite = new Graphics().rect(0, 0, 8, 4).fill(0xffaa00)
      sprite.x = this.ghostSprite.x
      sprite.y = this.ghostSprite.y
      this.app.stage.addChild(sprite)
      this.arrows.push({ sprite, vx: (dx / len) * ARROW_SPEED, vy: (dy / len) * ARROW_SPEED })
      this.ammo.arrows--
    } else if (this.activeTool === 'trap' && this.ammo.traps > 0) {
      const tx = Math.floor(mx / TILE_SIZE)
      const ty = Math.floor(my / TILE_SIZE)
      if (this.tileMap.isSolid(tx, ty + 1)) {
        const sprite = new Graphics().rect(0, 0, TILE_SIZE, 8).fill(0x00ff00)
        sprite.x = tx * TILE_SIZE
        sprite.y = ty * TILE_SIZE + TILE_SIZE - 8
        this.app.stage.addChild(sprite)
        this.traps.push({ sprite, tx, ty })
        this.ammo.traps--
      }
    } else if (this.activeTool === 'bomb' && this.ammo.bombs > 0) {
      const sprite = new Graphics().circle(0, 0, 10).fill(0x333333)
      sprite.x = this.ghostSprite.x
      sprite.y = this.ghostSprite.y
      this.app.stage.addChild(sprite)
      this.bombs.push({ sprite, timer: BOMB_FUSE, tx: mx, ty: my })
      this.ammo.bombs--
    }
  }

  private update(dt: number) {
    if (!this.replayStarted) return

    const frame = this.player.tick(dt)
    if (frame) {
      this.ghostSprite.x = frame.x
      this.ghostSprite.y = frame.y
    }

    for (const arrow of this.arrows) {
      arrow.sprite.x += arrow.vx * dt
      arrow.sprite.y += arrow.vy * dt
      if (this.collidesWithGhost(arrow.sprite.x, arrow.sprite.y, 8, 4)) {
        this.finish(true)
        return
      }
    }

    for (const bomb of this.bombs) {
      bomb.timer -= dt
      if (bomb.timer <= 0) {
        const dx = this.ghostSprite.x - bomb.tx
        const dy = this.ghostSprite.y - bomb.ty
        if (Math.hypot(dx, dy) <= BOMB_RADIUS) {
          this.finish(true)
          return
        }
        bomb.sprite.destroy()
      }
    }
    this.bombs = this.bombs.filter(b => b.timer > 0)

    for (const trap of this.traps) {
      if (this.collidesWithGhost(trap.sprite.x, trap.sprite.y, TILE_SIZE, 8)) {
        this.finish(true)
        return
      }
    }

    const goal = this.tileMap.goalPosition
    if (
      Math.abs(this.ghostSprite.x - goal.x) < TILE_SIZE &&
      Math.abs(this.ghostSprite.y - goal.y) < TILE_SIZE
    ) {
      this.finish(false)
    }

    if (this.player.done) this.finish(false)
  }

  private collidesWithGhost(x: number, y: number, w: number, h: number): boolean {
    const gx = this.ghostSprite.x
    const gy = this.ghostSprite.y
    const gw = TILE_SIZE * 0.8
    const gh = TILE_SIZE
    return x < gx + gw && x + w > gx && y < gy + gh && y + h > gy
  }

  private finish(defenderWon: boolean) {
    if (this.ticker) this.app.ticker.remove(this.ticker)
    window.removeEventListener('keydown', this.onKey)
    window.removeEventListener('keypress', this.onKeyPress)
    this.app.canvas.removeEventListener('click', this.onClick)
    this.onCompleteCb?.(defenderWon)
  }
}
