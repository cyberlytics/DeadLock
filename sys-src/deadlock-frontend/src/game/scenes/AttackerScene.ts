import { Application, Container, Graphics } from 'pixi.js'
import { soundManager } from '@/utils/sound-manager'
import type {
  TileMapData,
  ReplayData,
  ReplayFrame,
  CharacterAction,
  DefenderReplayData,
  ArrowPlacement,
  TrapPlacement,
  ObstaclePlacement,
  AttackerRoundOutcome,
  EffectEvent,
} from '../types'
import { createPhaseTimer, tickPhaseTimer, displaySeconds } from '../attacker/phase-timer'
import type { PhaseTimerState } from '../attacker/phase-timer'
import {
  TILE_SIZE,
  PLAYER_W,
  PLAYER_H,
  ARROW_SPEED,
  ARROW_W,
  ARROW_H,
} from '../types'
import { CountdownOverlay } from '../ui/CountdownOverlay'
import { TileMap } from '../maps/TileMap'
import { applyMovement, createMovementState, hasFallenIntoVoid } from '../physics/Movement'
import type { MovementState } from '../physics/Movement'
import { PlayerSprite } from '../player/PlayerSprite'
import type { LivesState } from '../defender/lives'
import { intersectsTrap } from '../defender/trap'
import {
  obstacleContactSide,
  obstacleHitbox,
  obstacleSlammedBetween,
} from '../defender/obstacle'
import { drawTrapGraphic, drawObstacleGraphic } from '../defender/sprites'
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

interface DefArrow {
  x: number
  y: number
  vx: number
  vy: number
  graphic: Graphics
}

interface SpawnedTrap {
  placement: TrapPlacement
  graphic: Graphics
}

interface SpawnedObstacle {
  placement: ObstaclePlacement
  graphic: Graphics
}

interface DefenderGhost {
  replay: DefenderReplayData
  sprite: PlayerSprite
  debugBox: Graphics
  nextArrowIdx: number
  nextTrapIdx: number
  nextObstacleIdx: number
}

const HIT_INVULN_SECONDS = 0.5

export interface AttackerHudUpdate {
  lives: LivesState
  timerSeconds: number | null
}

export interface HitResult {
  lives: LivesState
  eliminated: boolean
}

export class AttackerScene {
  private app: Application
  private mapData: TileMapData
  private defenderReplays: DefenderReplayData[]
  private onComplete: (replay: ReplayData, outcome: AttackerRoundOutcome) => void
  private onFail: () => void
  private onHudUpdate?: (s: AttackerHudUpdate) => void
  private recordHit: () => HitResult

  private tileMap!: TileMap
  private player!: PlayerSprite
  private worldContainer = new Container()
  private debugBox = new Graphics()
  private movState = createMovementState(0, 0)
  private input = { left: false, right: false, jump: false, dash: false }
  private ticker: ((ticker: { deltaMS: number }) => void) | null = null

  private elapsed = 0
  private prevElapsed = 0
  private frames: ReplayFrame[] = []
  private replayData: ReplayData | null = null

  private effects!: EffectsLayer
  private cameraX = 0
  private cameraY = 0
  private goalCompleteTimeout: number | null = null

  private goalReached = false
  private finishedByFailure = false
  private timedOut = false
  private timer: PhaseTimerState | null = null
  private lastHudTimerSeconds: number | null = null

  private defenderGhosts: DefenderGhost[] = []
  private activeArrows: DefArrow[] = []
  private spawnedTraps: SpawnedTrap[] = []
  private spawnedObstacles: SpawnedObstacle[] = []

  private lives: LivesState
  private invulnTimer = 0

  private onLiveFrame: ((x: number, y: number, facing: 1 | -1) => void) | undefined
  private onEffect: ((e: EffectEvent) => void) | undefined
  private onTimerTick: ((seconds: number) => void) | undefined
  private liveTimer = 0
  private readonly LIVE_INTERVAL = 50  // ms — ~20 fps stream rate

  constructor(
    app: Application,
    mapData: TileMapData,
    defenderReplays: DefenderReplayData[],
    initialLives: LivesState,
    recordHit: () => HitResult,
    onComplete: (replay: ReplayData, outcome: AttackerRoundOutcome) => void,
    onFail: () => void,
    onLiveFrame?: (x: number, y: number, facing: 1 | -1) => void,
    onHudUpdate?: (s: AttackerHudUpdate) => void,
    timeLimitMs?: number,
    onEffect?: (e: EffectEvent) => void,
    onTimerTick?: (seconds: number) => void,
  ) {
    this.app = app
    this.mapData = mapData
    this.defenderReplays = defenderReplays
    this.lives = initialLives
    this.recordHit = recordHit
    this.onComplete = onComplete
    this.onFail = onFail
    this.onLiveFrame = onLiveFrame
    this.onHudUpdate = onHudUpdate
    this.onEffect = onEffect
    this.onTimerTick = onTimerTick
    this.timer = timeLimitMs !== undefined ? createPhaseTimer(timeLimitMs) : null
  }

  mount() {
    this.app.stage.addChild(this.worldContainer)
    this.tileMap = new TileMap(this.mapData)
    this.worldContainer.addChild(this.tileMap.container)

    const start = this.tileMap.startPosition
    this.movState = createMovementState(start.x, start.y)

    this.player = new PlayerSprite('violet')
    this.player.container.x = start.x + PLAYER_W / 2
    this.player.container.y = start.y
    this.worldContainer.addChild(this.player.container)
    this.worldContainer.addChild(this.debugBox)

    for (const rep of this.defenderReplays) {
      const sprite = new PlayerSprite('teal')
      sprite.container.alpha = 0.45
      const dBox = new Graphics()
      this.worldContainer.addChild(sprite.container)
      this.worldContainer.addChild(dBox)
      this.defenderGhosts.push({
        replay: rep, sprite, debugBox: dBox,
        nextArrowIdx: 0, nextTrapIdx: 0, nextObstacleIdx: 0,
      })
    }

    // Zuletzt hinzugefügt, damit Partikel über allen anderen World-Objekten liegen
    this.effects = new EffectsLayer(this.worldContainer, this.onEffect)

    window.addEventListener('keydown', this.onKey)
    window.addEventListener('keyup', this.onKey)

    this.ticker = (ticker) => this.update(ticker.deltaMS / 1000, ticker.deltaMS)
    this.app.ticker.add(this.ticker)

    // Kamera-Position vor dem ersten Frame setzen — verhindert Aufblitzen am Ursprung.
    this.updateCameraTarget()
    this.applyCamera()

    this.emitHud()
  }

  private onKey = (e: KeyboardEvent) => {
    const down = e.type === 'keydown'
    if (e.code === 'KeyA' || e.code === 'ArrowLeft')  this.input.left  = down
    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.input.right = down
    if (e.code === 'Space' || e.code === 'KeyW')      this.input.jump  = down
    if (e.code === 'ShiftLeft')                       this.input.dash  = down
  }

  private update(dt: number, deltaMS: number) {
    // Effekte laufen auch nach Phasenende weiter (sonst frieren Partikel/Shake
    // während End-Overlays ein).
    this.effects.update(deltaMS)

    if (!(this.goalReached || this.finishedByFailure || this.timedOut)) {
      this.prevElapsed = this.elapsed
      this.elapsed += deltaMS
      if (this.timer) {
        this.timer = tickPhaseTimer(this.timer, deltaMS)
        if (this.timer.expired) {
          this.handleTimeout()
          // Kamera noch anwenden bevor wir zurückkehren
          this.updateCameraTarget()
          this.applyCamera()
          return
        }
        // HUD nur bei Sekundenwechsel aktualisieren (1×/s statt 60×/s)
        if (displaySeconds(this.timer.remainingMs) !== this.lastHudTimerSeconds) this.emitHud()
      }
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt)

      const prevMov = this.movState
      this.movState = applyMovement(
        this.movState, this.input, dt,
        (tx, ty) => this.tileMap.isSolid(tx, ty),
        (tx, ty) => this.tileMap.isPlatform(tx, ty),
      )
      const djEffect = doubleJumpEffect(prevMov, this.movState)
      if (djEffect) this.effects.playEffect(djEffect)

      // Bewegungs-Sounds (aus prevMov abgeleitet, deckt Landung + Sprung + Double-Jump)
      if (!prevMov.onGround && this.movState.onGround) {
        if (prevMov.vy > 600) soundManager.play('landHard')
        else soundManager.play('land')
      }
      if (prevMov.onGround && !this.movState.onGround && this.movState.vy < 0) {
        soundManager.play('jump')
      }
      if (prevMov.boostAvailable && !this.movState.boostAvailable) {
        soundManager.play('jump')
      }

      // Sturz in ein Loch im Boden: kostet ein Leben + Respawn (oder Aus bei letztem Leben)
      this.checkVoidFall()

      this.frames.push({
        timestamp: this.elapsed,
        x: this.movState.x,
        y: this.movState.y,
        facing: this.movState.facing,
        action: getAction(this.movState),
      })

      this.liveTimer += deltaMS
      if (this.liveTimer >= this.LIVE_INTERVAL && this.onLiveFrame) {
        this.onLiveFrame(this.movState.x, this.movState.y, this.movState.facing)
        this.liveTimer = 0
      }

      this.player.container.x = this.movState.x + PLAYER_W / 2
      this.player.container.y = this.movState.y
      this.player.update(this.movState.facing)

      this.debugBox.clear()
        .rect(this.movState.x, this.movState.y, PLAYER_W, PLAYER_H)
        .stroke({ color: 0x00ff00, width: 2 })

      this.updateDefenderGhosts(dt)
      this.updateObstacleGraphics()
      this.checkPersistentCollisions()

      if (this.isOnGoal()) this.startCountdown()
    }

    // Kamera + Shake-Versatz jeden Frame anwenden — auch nach Phasenende,
    // damit Partikel-Overlays nicht einfrieren.
    this.updateCameraTarget()
    this.applyCamera()
  }

  private updateDefenderGhosts(dt: number) {
    for (const ghost of this.defenderGhosts) {
      const frame = this.interpolateDefender(ghost.replay, this.elapsed)
      ghost.sprite.container.x = frame.x + PLAYER_W / 2
      ghost.sprite.container.y = frame.y
      ghost.sprite.update(frame.facing)
      ghost.debugBox.clear()
        .rect(frame.x, frame.y, PLAYER_W, PLAYER_H)
        .stroke({ color: 0x00BBBB, width: 2, alpha: 0.5 })

      const arrows = ghost.replay.arrowPlacements ?? []
      while (
        ghost.nextArrowIdx < arrows.length &&
        arrows[ghost.nextArrowIdx].timestamp <= this.elapsed
      ) {
        this.spawnArrowFromPlacement(arrows[ghost.nextArrowIdx])
        ghost.nextArrowIdx++
      }
      const traps = ghost.replay.traps ?? []
      while (
        ghost.nextTrapIdx < traps.length &&
        traps[ghost.nextTrapIdx].timestamp <= this.elapsed
      ) {
        this.spawnTrap(traps[ghost.nextTrapIdx])
        ghost.nextTrapIdx++
      }
      const obstacles = ghost.replay.obstacles ?? []
      while (
        ghost.nextObstacleIdx < obstacles.length &&
        obstacles[ghost.nextObstacleIdx].timestamp <= this.elapsed
      ) {
        this.spawnObstacle(obstacles[ghost.nextObstacleIdx])
        ghost.nextObstacleIdx++
      }
    }

    this.updateActiveArrows(dt)
  }

  private spawnArrowFromPlacement(placement: ArrowPlacement) {
    const g = new Graphics()
    g.rect(0, 0, ARROW_W, ARROW_H).fill(0xFF3333)
    g.rect(0, 0, ARROW_W, ARROW_H).stroke({ color: 0xCC0000, width: 1 })
    g.pivot.set(ARROW_W / 2, ARROW_H / 2)
    const startX = placement.tileX * TILE_SIZE + TILE_SIZE / 2
    const startY = placement.tileY * TILE_SIZE + TILE_SIZE / 2
    g.x = startX
    g.y = startY
    this.worldContainer.addChild(g)
    this.activeArrows.push({
      x: startX, y: startY,
      vx: placement.direction * ARROW_SPEED, vy: 0,
      graphic: g,
    })
  }

  private spawnTrap(placement: TrapPlacement) {
    const graphic = drawTrapGraphic(placement.tileX, placement.tileY)
    this.worldContainer.addChild(graphic)
    this.spawnedTraps.push({ placement, graphic })
  }

  private spawnObstacle(placement: ObstaclePlacement) {
    const graphic = drawObstacleGraphic()
    graphic.x = placement.tileX * TILE_SIZE
    graphic.y = placement.tileY * TILE_SIZE
    this.worldContainer.addChild(graphic)
    this.spawnedObstacles.push({ placement, graphic })
  }

  private updateActiveArrows(dt: number) {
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
        this.effects.playEffect(arrowSparkEffect(arrow.x, arrow.y, arrow.vx))
        this.worldContainer.removeChild(arrow.graphic)
        arrow.graphic.destroy()
        return false
      }
      if (arrow.x < 0 || arrow.x > worldW || arrow.y < 0 || arrow.y > worldH) {
        this.worldContainer.removeChild(arrow.graphic)
        arrow.graphic.destroy()
        return false
      }

      const aLeft   = arrow.x - ARROW_W / 2
      const aTop    = arrow.y - ARROW_H / 2
      const aRight  = aLeft + ARROW_W
      const aBottom = aTop  + ARROW_H
      const pLeft   = this.movState.x
      const pTop    = this.movState.y
      const pRight  = pLeft + PLAYER_W
      const pBottom = pTop  + PLAYER_H

      if (aLeft < pRight && aRight > pLeft && aTop < pBottom && aBottom > pTop) {
        this.worldContainer.removeChild(arrow.graphic)
        arrow.graphic.destroy()
        this.triggerHit()
        return false
      }
      return true
    })
  }

  private updateObstacleGraphics() {
    for (const ob of this.spawnedObstacles) {
      const box = obstacleHitbox(ob.placement, this.elapsed)
      if (!box) continue
      ob.graphic.x = box.x
      ob.graphic.y = box.y
      if (obstacleSlammedBetween(ob.placement, this.prevElapsed, this.elapsed)) {
        this.effects.playEffect(obstacleSlamEffect(box))
      }
    }
  }

  private checkPersistentCollisions() {
    if (this.invulnTimer === 0) {
      for (const t of this.spawnedTraps) {
        if (intersectsTrap(t.placement, this.movState.x, this.movState.y)) {
          this.triggerHit()
          return
        }
      }
    }
    this.resolveObstacleContacts()
  }

  /**
   * Obstacle-Kollision:
   * - 'top'  (Spieler oben drauf): Block als Plattform — snap auf Oberkante.
   *          Wird der Spieler dabei gegen eine Decken-Kachel gedrückt → Crush.
   * - 'bottom' (Block über Spieler): Block drückt Spieler nach unten.
   *          Steht der Spieler bereits auf dem Boden → Crush.
   * - 'horizontal': Block wirkt wie eine Wand — Spieler wird seitlich herausgeschoben,
   *          kein Schaden.
   */
  private resolveObstacleContacts() {
    for (const ob of this.spawnedObstacles) {
      const side = obstacleContactSide(
        ob.placement, this.movState.x, this.movState.y, this.elapsed,
      )
      if (side === 'top') {
        const box = obstacleHitbox(ob.placement, this.elapsed)!
        const snappedY = box.y - PLAYER_H
        this.movState = { ...this.movState, y: snappedY, vy: 0, onGround: true }
        if (this.invulnTimer === 0) {
          const headRow = Math.floor(snappedY / TILE_SIZE)
          const colL = Math.floor(this.movState.x / TILE_SIZE)
          const colR = Math.floor((this.movState.x + PLAYER_W - 1) / TILE_SIZE)
          if (this.tileMap.isSolid(colL, headRow) || this.tileMap.isSolid(colR, headRow)) {
            this.triggerHit()
            return
          }
        }
      } else if (side === 'bottom') {
        const box = obstacleHitbox(ob.placement, this.elapsed)!
        // Spieler-Kopf unter die Block-Unterkante drücken
        this.movState = { ...this.movState, y: box.y + box.h, vy: Math.max(0, this.movState.vy) }
        // Crush nur wenn Spieler vorher auf dem Boden stand (kann nicht ausweichen)
        if (this.invulnTimer === 0 && this.movState.onGround) {
          this.triggerHit()
          return
        }
      } else if (side === 'horizontal') {
        const box = obstacleHitbox(ob.placement, this.elapsed)!
        const pcx = this.movState.x + PLAYER_W / 2
        if (pcx <= box.x + box.w / 2) {
          this.movState = { ...this.movState, x: box.x - PLAYER_W, vx: Math.min(0, this.movState.vx) }
        } else {
          this.movState = { ...this.movState, x: box.x + box.w, vx: Math.max(0, this.movState.vx) }
        }
      }
    }
  }

  private triggerHit() {
    if (this.finishedByFailure || this.goalReached) return
    this.effects.playEffect({
      kind: 'hit-burst',
      x: this.movState.x + PLAYER_W / 2,
      y: this.movState.y + PLAYER_H / 2,
    })
    this.effects.shake(6, 200)
    const result = this.recordHit()
    this.lives = result.lives
    this.invulnTimer = HIT_INVULN_SECONDS
    this.emitHud()
    soundManager.play('die')
    if (result.eliminated) {
      this.finishedByFailure = true
      const cd = new CountdownOverlay(this.app, 'TREFFER!', 2, () => this.onFail())
      cd.mount()
    }
  }

  /**
   * Sturz durch ein Loch im Boden: Der Spieler verliert ein Leben und spawnt am Start
   * neu. Beim letzten Leben endet stattdessen die Runde (wie ein tödlicher Treffer),
   * damit das Spiel nicht bis zum Timer-Ablauf weiterläuft, während der Spieler fällt.
   */
  private checkVoidFall() {
    if (this.finishedByFailure || this.goalReached) return
    const worldH = this.mapData.height * TILE_SIZE
    if (!hasFallenIntoVoid(this.movState.y, worldH)) return

    this.effects.shake(6, 200)
    const result = this.recordHit()
    this.lives = result.lives
    this.emitHud()
    soundManager.play('die')
    if (result.eliminated) {
      this.finishedByFailure = true
      const cd = new CountdownOverlay(this.app, 'ABGESTÜRZT!', 2, () => this.onFail())
      cd.mount()
    } else {
      this.respawnAtStart()
    }
  }

  private respawnAtStart() {
    const start = this.tileMap.startPosition
    this.movState = createMovementState(start.x, start.y)
    this.invulnTimer = HIT_INVULN_SECONDS
    this.player.container.x = this.movState.x + PLAYER_W / 2
    this.player.container.y = this.movState.y
  }

  private isOnGoal(): boolean {
    const goal = this.tileMap.goalPosition
    return (
      this.movState.x < goal.x + TILE_SIZE &&
      this.movState.x + PLAYER_W > goal.x &&
      this.movState.y < goal.y + TILE_SIZE &&
      this.movState.y + PLAYER_H > goal.y
    )
  }

  private startCountdown() {
    this.goalReached = true
    soundManager.play('goalReached')
    soundManager.fadeOutMusic(1800)
    const goal = this.tileMap.goalPosition
    this.effects.playEffect({
      kind: 'goal-sparkle',
      x: goal.x + TILE_SIZE / 2,
      y: goal.y + TILE_SIZE / 2,
    })
    this.replayData = {
      frames: this.frames,
      mapId: this.mapData.id,
      duration: this.elapsed + 100,
    }
    // 500 ms Delay, damit das Sparkle sichtbar ist, bevor die Engine die Scene zerstört
    this.goalCompleteTimeout = window.setTimeout(() => {
      this.goalCompleteTimeout = null
      this.onComplete(this.replayData!, 'goal')
    }, 500)
  }

  private handleTimeout() {
    this.timedOut = true
    // Regelstrafe: Zeitüberschreitung kostet ein Leben — bewusst ohne invulnTimer,
    // da es kein Kollisionstreffer ist.
    const result = this.recordHit()
    this.lives = result.lives
    this.emitHud()
    if (result.eliminated) {
      const cd = new CountdownOverlay(this.app, 'ZEIT ABGELAUFEN!', 2, () => this.onFail())
      cd.mount()
      return
    }
    const partial: ReplayData = {
      frames: this.frames,
      mapId: this.mapData.id,
      duration: this.elapsed + 100,
    }
    this.replayData = partial
    const cd = new CountdownOverlay(this.app, 'ZEIT ABGELAUFEN', 2, () =>
      this.onComplete(partial, 'timeout'),
    )
    cd.mount()
  }

  private interpolateDefender(
    replay: DefenderReplayData,
    ms: number,
  ): { x: number; y: number; facing: 1 | -1 } {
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

  private emitHud() {
    const timerSeconds = this.timer ? displaySeconds(this.timer.remainingMs) : null
    this.lastHudTimerSeconds = timerSeconds
    this.onHudUpdate?.({ lives: this.lives, timerSeconds })
    if (timerSeconds !== null) this.onTimerTick?.(timerSeconds)
  }

  /** Berechnet die Ziel-Kameraposition (ohne Shake) — wird vor allen Renders einmal pro Frame aktualisiert. */
  private updateCameraTarget() {
    const pos = computeCameraPosition(
      this.mapData.width  * TILE_SIZE,
      this.mapData.height * TILE_SIZE,
      this.app.screen.width,
      this.app.screen.height,
      this.movState.x + TILE_SIZE * 0.5,
      this.movState.y + TILE_SIZE * 0.5,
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
    if (this.goalCompleteTimeout !== null) {
      clearTimeout(this.goalCompleteTimeout)
      this.goalCompleteTimeout = null
    }
    window.removeEventListener('keydown', this.onKey)
    window.removeEventListener('keyup', this.onKey)
    for (const arrow of this.activeArrows) arrow.graphic.destroy()
    this.activeArrows = []
    this.app.stage.removeChild(this.worldContainer)
    this.worldContainer.destroy({ children: true })
  }
}

