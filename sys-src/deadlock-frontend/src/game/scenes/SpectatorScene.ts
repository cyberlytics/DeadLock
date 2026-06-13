import { Application, Container, Graphics } from 'pixi.js'
import type { TileMapData, ReplayData, EffectEvent } from '../types'
import { TILE_SIZE, PLAYER_W, PLAYER_H, ARROW_W, ARROW_H } from '../types'
import { TileMap } from '../maps/TileMap'
import { PlayerSprite } from '../player/PlayerSprite'
import { EffectsLayer } from '../effects/EffectsLayer'

interface LiveSample {
  x: number
  y: number
  facing: 1 | -1
  t: number  // performance.now() when the sample was received
}

interface ShotArrow {
  x: number
  y: number
  vx: number
  vy: number
  graphic: Graphics
}

/**
 * Renders the map and a ghost of the active player at streamed live-frame positions.
 * When attackerReplay is provided (defender phase), also replays the attacker ghost
 * so the spectating attacker can see both the replay and the live defender.
 *
 * Live ghost position is temporally interpolated: we render INTERP_DELAY ms behind
 * real-time so we always have two bracketing samples to lerp between, avoiding the
 * visible stutter that comes from snapping directly to each received position.
 * The live ghost is hidden until the first real sample arrives to prevent it from
 * appearing at the wrong position (e.g. the map start) during the opponent's countdown.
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

  // Interpolation buffer: samples arrive ~every 50ms, we render 100ms behind real-time
  private liveSamples: LiveSample[] = []
  private readonly INTERP_DELAY = 100  // ms behind real-time

  // Live arrows fired by the defender, simulated locally after receiving spawn events
  private shotArrows: ShotArrow[] = []

  // Attacker replay ghost shown during defender phase
  private replayGhost: PlayerSprite | null = null
  private replayGhostDebug = new Graphics()
  private replayElapsed = 0

  private effects!: EffectsLayer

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
    this.liveGhost.container.visible = false  // hidden until first real frame arrives
    this.worldContainer.addChild(this.liveGhost.container)
    this.worldContainer.addChild(this.liveGhostDebug)

    // Effekt-Layer zuletzt: Partikel liegen über allen anderen World-Objekten
    this.effects = new EffectsLayer(this.worldContainer)

    // Camera starts at start position; will follow live ghost once frames arrive
    const start = this.tileMap.startPosition
    this.updateCamera(start.x, start.y)

    this.ticker = (t) => this.update(t.deltaMS)
    this.app.ticker.add(this.ticker)
  }

  /** Spielt einen vom Gegner empfangenen Effekt lokal ab — ohne Rebroadcast. */
  playEffect(e: EffectEvent) {
    this.effects.playEffectLocal(e)
  }

  addLiveShotArrow(startX: number, startY: number, vx: number, vy: number) {
    const graphic = new Graphics()
    graphic.rect(0, 0, ARROW_W, ARROW_H).fill(0xFFCC00)
    graphic.pivot.set(ARROW_W / 2, ARROW_H / 2)
    graphic.x = startX
    graphic.y = startY
    this.worldContainer.addChild(graphic)
    this.shotArrows.push({ x: startX, y: startY, vx, vy, graphic })
  }

  updateLiveFrame(x: number, y: number, facing: 1 | -1) {
    this.liveSamples.push({ x, y, facing, t: performance.now() })
    // Keep only enough samples to cover the interpolation window
    if (this.liveSamples.length > 8) this.liveSamples.shift()
  }

  private getInterpolatedLive(): { x: number; y: number; facing: 1 | -1 } | null {
    const s = this.liveSamples
    if (s.length === 0) return null
    if (s.length === 1) return s[0]

    const renderAt = performance.now() - this.INTERP_DELAY

    // Find two samples that bracket the render time and lerp between them
    for (let i = s.length - 1; i >= 1; i--) {
      const a = s[i - 1]
      const b = s[i]
      if (a.t <= renderAt && renderAt <= b.t) {
        const span = b.t - a.t
        const frac = span > 0 ? (renderAt - a.t) / span : 1
        return {
          x: a.x + (b.x - a.x) * frac,
          y: a.y + (b.y - a.y) * frac,
          facing: frac >= 0.5 ? b.facing : a.facing,
        }
      }
    }

    // renderAt is behind the oldest sample: just use it
    if (renderAt < s[0].t) return s[0]

    // renderAt is past the newest sample: extrapolate using last known velocity,
    // capped at 1.5× the last frame interval to avoid flying off during gaps
    const last = s[s.length - 1]
    const prev = s[s.length - 2]
    const span = last.t - prev.t
    if (span > 0) {
      const frac = Math.min((renderAt - last.t) / span, 1.5)
      return {
        x: last.x + (last.x - prev.x) * frac,
        y: last.y + (last.y - prev.y) * frac,
        facing: last.facing,
      }
    }

    return last
  }

  private update(deltaMS: number) {
    let replayPos: { x: number; y: number } | null = null

    // Update replay ghost (attacker replay during defender phase).
    // Only advance once live frames have arrived — this gates the replay clock to the
    // moment the defender actually starts playing (after their countdown), keeping both
    // sides in sync.
    if (this.attackerReplay && this.replayGhost) {
      if (this.liveSamples.length > 0) this.replayElapsed += deltaMS
      const frame = this.interpolateReplay(this.attackerReplay, this.replayElapsed)
      this.replayGhost.container.x = frame.x + PLAYER_W / 2
      this.replayGhost.container.y = frame.y
      this.replayGhost.update(frame.facing)
      this.replayGhostDebug.clear()
        .rect(frame.x, frame.y, PLAYER_W, PLAYER_H)
        .stroke({ color: 0x7F77DD, width: 2, alpha: 0.4 })
      replayPos = frame
    }

    const live = this.getInterpolatedLive()

    if (live) {
      this.liveGhost.container.visible = true
      this.liveGhost.container.x = live.x + PLAYER_W / 2
      this.liveGhost.container.y = live.y
      this.liveGhost.update(live.facing)
      this.liveGhostDebug.clear()
        .rect(live.x, live.y, PLAYER_W, PLAYER_H)
        .stroke({ color: this.attackerReplay ? 0x00BBAA : 0x7F77DD, width: 2, alpha: 0.4 })
    } else {
      this.liveGhost.container.visible = false
      this.liveGhostDebug.clear()
    }

    this.updateArrows(deltaMS / 1000)
    this.effects.update(deltaMS)

    // Camera: follow live ghost when available, fall back to replay ghost, then start position
    const camPos = live ?? replayPos ?? this.tileMap.startPosition
    this.updateCamera(camPos.x, camPos.y)
  }

  private updateArrows(dt: number) {
    const worldW = this.mapData.width  * TILE_SIZE
    const worldH = this.mapData.height * TILE_SIZE

    this.shotArrows = this.shotArrows.filter((arrow) => {
      arrow.x += arrow.vx * dt
      arrow.y += arrow.vy * dt
      arrow.graphic.x = arrow.x
      arrow.graphic.y = arrow.y

      const tileX = Math.floor(arrow.x / TILE_SIZE)
      const tileY = Math.floor(arrow.y / TILE_SIZE)
      if (this.tileMap.isSolid(tileX, tileY)) {
        this.worldContainer.removeChild(arrow.graphic)
        arrow.graphic.destroy()
        return false
      }

      if (arrow.x < 0 || arrow.x > worldW || arrow.y < 0 || arrow.y > worldH) {
        this.worldContainer.removeChild(arrow.graphic)
        arrow.graphic.destroy()
        return false
      }

      return true
    })
  }

  private interpolateReplay(replay: ReplayData, ms: number): { x: number; y: number; facing: 1 | -1 } {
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
