import { Application, Container, Graphics } from 'pixi.js'
import type { TileMapData, ReplayData, ReplayFrame } from '../types'
import { TILE_SIZE, PLAYER_W, PLAYER_H } from '../types'
import { TileMap } from '../maps/TileMap'
import { PlayerSprite } from '../player/PlayerSprite'

export class ReplayScene {
  private app: Application
  private mapData: TileMapData
  private replay: ReplayData
  private onComplete: () => void

  private worldContainer = new Container()
  private debugBox = new Graphics()
  private tileMap!: TileMap
  private player!: PlayerSprite
  private ticker: ((ticker: { deltaMS: number }) => void) | null = null

  private elapsed = 0  // ms seit Replay-Start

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

    this.player = new PlayerSprite('violet')
    this.worldContainer.addChild(this.player.container)
    this.worldContainer.addChild(this.debugBox)

    this.ticker = (ticker) => this.update(ticker.deltaMS)
    this.app.ticker.add(this.ticker)
  }

  private update(deltaMS: number) {
    this.elapsed += deltaMS

    const frame = this.interpolate(this.elapsed)

    this.player.container.x = frame.x + PLAYER_W / 2
    this.player.container.y = frame.y
    this.player.update(frame.facing)

    this.debugBox.clear()
      .rect(frame.x, frame.y, PLAYER_W, PLAYER_H)
      .stroke({ color: 0x00ff00, width: 2 })

    this.updateCamera(frame.x, frame.y)

    if (this.elapsed >= this.replay.duration) {
      this.onComplete()
    }
  }

  // Lineares Interpolieren zwischen den zwei Frames die `ms` einschließen
  private interpolate(ms: number): Pick<ReplayFrame, 'x' | 'y' | 'facing'> {
    const frames = this.replay.frames
    if (!frames.length) return { x: 0, y: 0, facing: 1 }

    // Letzten Frame clamp-en wenn Replay zu Ende
    if (ms >= frames[frames.length - 1].timestamp) {
      return frames[frames.length - 1]
    }

    // Binärsuche wäre effizienter, aber bei ~1800 Frames ist linear schnell genug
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
    this.app.stage.removeChild(this.worldContainer)
    this.worldContainer.destroy({ children: true })
  }
}
