import { Application, Container, Graphics } from 'pixi.js'
import type { TileMapData, ReplayData } from '../types'
import { TILE_SIZE, PLAYER_W, PLAYER_H } from '../types'
import { TileMap } from '../maps/TileMap'
import { PlayerSprite } from '../player/PlayerSprite'

/**
 * Renders the map and a ghost of the active player at streamed live-frame positions.
 * When attackerReplay is provided (defender phase), also replays the attacker ghost
 * so the spectating attacker can see both the replay and the live defender.
 */
export class SpectatorScene {
  private app: Application
  private mapData: TileMapData
  private attackerReplay: ReplayData | null

  private worldContainer = new Container()
  private tileMap!: TileMap

  // Ghost for the player whose live position is streamed
  private liveGhost!: PlayerSprite
  private liveGhostDebug = new Graphics()
  private liveX = 0
  private liveY = 0
  private liveFacing: 1 | -1 = 1

  // Attacker replay ghost shown during defender phase
  private replayGhost: PlayerSprite | null = null
  private replayGhostDebug = new Graphics()
  private replayElapsed = 0

  private ticker: ((t: { deltaMS: number }) => void) | null = null

  constructor(app: Application, mapData: TileMapData, attackerReplay: ReplayData | null) {
    this.app = app
    this.mapData = mapData
    this.attackerReplay = attackerReplay
  }

  mount() {
    this.app.stage.addChild(this.worldContainer)

    this.tileMap = new TileMap(this.mapData)
    this.worldContainer.addChild(this.tileMap.container)

    // During defender phase: show the violet attacker ghost from replay
    if (this.attackerReplay) {
      this.replayGhost = new PlayerSprite('violet')
      this.replayGhost.container.alpha = 0.45
      this.worldContainer.addChild(this.replayGhost.container)
      this.worldContainer.addChild(this.replayGhostDebug)
    }

    // Live ghost: violet during attacker phase, teal during defender phase
    const color = this.attackerReplay ? 'teal' : 'violet'
    this.liveGhost = new PlayerSprite(color)
    this.liveGhost.container.alpha = 0.75
    this.worldContainer.addChild(this.liveGhost.container)
    this.worldContainer.addChild(this.liveGhostDebug)

    // Start at map start position for sensible initial camera
    const start = this.tileMap.startPosition
    this.liveX = start.x
    this.liveY = start.y

    this.ticker = (t) => this.update(t.deltaMS)
    this.app.ticker.add(this.ticker)
  }

  updateLiveFrame(x: number, y: number, facing: 1 | -1) {
    this.liveX = x
    this.liveY = y
    this.liveFacing = facing
  }

  private update(deltaMS: number) {
    // Update replay ghost (attacker replay during defender phase)
    if (this.attackerReplay && this.replayGhost) {
      this.replayElapsed += deltaMS
      const frame = this.interpolate(this.attackerReplay, this.replayElapsed)
      this.replayGhost.container.x = frame.x + PLAYER_W / 2
      this.replayGhost.container.y = frame.y
      this.replayGhost.update(frame.facing)
      this.replayGhostDebug.clear()
        .rect(frame.x, frame.y, PLAYER_W, PLAYER_H)
        .stroke({ color: 0x7F77DD, width: 2, alpha: 0.4 })
    }

    // Update live ghost
    this.liveGhost.container.x = this.liveX + PLAYER_W / 2
    this.liveGhost.container.y = this.liveY
    this.liveGhost.update(this.liveFacing)
    this.liveGhostDebug.clear()
      .rect(this.liveX, this.liveY, PLAYER_W, PLAYER_H)
      .stroke({ color: this.attackerReplay ? 0x00BBAA : 0x7F77DD, width: 2, alpha: 0.4 })

    // Camera follows replay ghost (if present) otherwise live ghost
    const camX = this.replayGhost ? (this.liveX) : this.liveX
    const camY = this.liveY
    this.updateCamera(camX, camY)
  }

  private interpolate(replay: ReplayData, ms: number): { x: number; y: number; facing: 1 | -1 } {
    const frames = replay.frames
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
    const px = x + PLAYER_W / 2
    const py = y + PLAYER_H / 2
    this.worldContainer.x = worldW <= sw ? (sw - worldW) / 2 : Math.min(0, Math.max(sw - worldW, sw / 2 - px))
    this.worldContainer.y = worldH <= sh ? (sh - worldH) / 2 : Math.min(0, Math.max(sh - worldH, sh / 2 - py))
  }

  destroy() {
    if (this.ticker) this.app.ticker.remove(this.ticker)
    this.app.stage.removeChild(this.worldContainer)
    this.worldContainer.destroy({ children: true })
  }
}
