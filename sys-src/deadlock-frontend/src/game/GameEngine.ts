import { Application } from 'pixi.js'
import { soundManager } from '@/utils/sound-manager'
import type { TileMapData, ReplayData, DefenderReplayData, EffectEvent } from './types'
import { ATTACKER_TIME_LIMIT_MS } from './types'
import { savedMapToTileMapData } from '@/api/maps-api'
import { AttackerScene } from './scenes/AttackerScene'
import type { AttackerHudUpdate } from './scenes/AttackerScene'
import { DefenderScene } from './scenes/DefenderScene'
import { SpectatorScene } from './scenes/SpectatorScene'
import type { DefenderHudUpdate } from './scenes/DefenderScene'
import { CountdownOverlay } from './ui/CountdownOverlay'
import { WinScreen } from './ui/WinScreen'
import { createLives, takeHit, isEliminated } from './defender/lives'
import type { LivesState } from './defender/lives'

// Vite löst diesen Glob einmalig beim Build auf — alle Map-JSONs werden als lazy chunks gebündelt
const mapModules = import.meta.glob<{ default: TileMapData }>('../assets/maps/*.json')

export const ROUNDS_TO_WIN = 4

export type GameHudPhase = 'attacker' | 'defender' | 'transition'

export interface GameHudUpdate {
  phase: GameHudPhase
  defender?: DefenderHudUpdate
  attacker?: AttackerHudUpdate
}

// Ergebnis eines Treffers — wird an die Scene zurückgegeben, damit sie auf Eliminierung reagieren kann.
export interface HitResult {
  lives: LivesState
  eliminated: boolean
}

export class GameEngine {
  private app: Application
  private canvas: HTMLCanvasElement
  private mapData: TileMapData | null = null

  private defenderReplays: DefenderReplayData[] = []
  private roundsCompleted = 0
  private activeDefenderScene: DefenderScene | null = null

  // Match-weiter Leben-Pool: wird über alle Runden + beide Phasen geteilt.
  // Bei 0 endet das gesamte Match (Verteidiger gewinnt).
  private matchLives: LivesState = createLives()

  private onProgress:  ((completed: number) => void) | null = null
  private onMainMenu:  ((winner: 'attacker' | 'defender', roundsCompleted: number) => void) | null = null
  private onHud:       ((s: GameHudUpdate) => void) | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.app = new Application()
    this.canvas = canvas
  }

  async init() {
    await this.app.init({ canvas: this.canvas, resizeTo: window, background: 0x1A1A18 })
  }

  async loadMap(mapId: string) {
    const key = `../assets/maps/${mapId}.json`
    const loader = mapModules[key]
    if (loader) {
      const mod = await loader()
      this.mapData = mod.default
      return
    }
    let res: Response
    try {
      res = await fetch(`/api/maps/${mapId}`, { credentials: 'include' })
    } catch {
      throw new Error('NETWORK_ERROR')
    }
    if (!res.ok) throw new Error(`Unknown map: ${mapId}`)
    this.mapData = savedMapToTileMapData(await res.json())
  }

  start(
    onProgress?: (completed: number) => void,
    onMainMenu?: (winner: 'attacker' | 'defender', roundsCompleted: number) => void,
    onHud?: (s: GameHudUpdate) => void,
  ) {
    if (!this.mapData) return
    this.onProgress = onProgress ?? null
    this.onMainMenu = onMainMenu ?? null
    this.onHud      = onHud      ?? null
    this.matchLives = createLives()
    this.onProgress?.(0)
    this.startAttackerPhase()
  }

  // Wird von den Scenes bei jedem Treffer gerufen; reduziert den Match-Pool und meldet, ob das Match endet.
  private recordHit = (): HitResult => {
    this.matchLives = takeHit(this.matchLives)
    return { lives: this.matchLives, eliminated: isEliminated(this.matchLives) }
  }

  private startAttackerPhase() {
    const attackerScene = new AttackerScene(
      this.app,
      this.mapData!,
      this.defenderReplays,
      this.matchLives,
      this.recordHit,
      (attackerReplay) => {
        attackerScene.destroy()
        this.roundsCompleted++
        this.onProgress?.(this.roundsCompleted)
        if (this.roundsCompleted >= ROUNDS_TO_WIN) {
          this.showWinScreen('attacker')
        } else {
          soundManager.play('roundWin')
          this.onHud?.({ phase: 'transition' })
          const cd = new CountdownOverlay(this.app, 'SPIELERWECHSEL', 3, () => {
            this.startDefenderPhase(attackerReplay)
          })
          cd.mount()
        }
      },
      () => {
        attackerScene.destroy()
        this.showWinScreen('defender')
      },
      undefined,
      (hud) => this.onHud?.({ phase: 'attacker', attacker: hud }),
      ATTACKER_TIME_LIMIT_MS,
    )
    attackerScene.mount()
  }

  private startDefenderPhase(attackerReplay: ReplayData) {
    const defenderScene = new DefenderScene(
      this.app,
      this.mapData!,
      attackerReplay,
      this.matchLives,
      (defReplay, defenderWon) => {
        this.defenderReplays.push(defReplay)
        defenderScene.destroy()
        this.activeDefenderScene = null
        // Konnte der Verteidiger den Ghost nicht stoppen (er erreicht das Ziel), gewinnt der
        // Angreifer das Match sofort — egal in welcher Runde.
        if (!defenderWon) {
          this.showWinScreen('attacker')
          return
        }
        // Phasen-Wechsel: WeaponHUD aus dem Verteidiger soll während des Countdowns nicht
        // mehr sichtbar sein.
        this.onHud?.({ phase: 'transition' })
        const cd = new CountdownOverlay(this.app, 'NEUE PHASE', 3, () => {
          this.startAttackerPhase()
        })
        cd.mount()
      },
      undefined,
      undefined,
      (hud) => this.onHud?.({ phase: 'defender', defender: hud }),
    )
    this.activeDefenderScene = defenderScene
    defenderScene.mount()
  }

  /** Forwards a UI weapon selection (button click) to the currently active DefenderScene. */
  selectWeapon(input: string) {
    this.activeDefenderScene?.selectWeaponInput(input)
  }

  private showWinScreen(winner: 'attacker' | 'defender') {
    // Phasen-HUD leeren, damit Vue-Overlays (z. B. das Defender-WeaponHUD, das nur
    // während phase === 'defender' sichtbar ist) nicht über der Canvas-WinScreen
    // hängen bleiben und der Bildschirm eingefroren wirkt.
    this.onHud?.({ phase: 'transition' })
    const finishedRounds = this.roundsCompleted
    const screen = new WinScreen(
      this.app,
      winner,
      () => {
        this.defenderReplays = []
        this.roundsCompleted = 0
        this.matchLives = createLives()
        this.onProgress?.(0)
        screen.destroy()
        soundManager.stopMusic()
        this.onHud?.({ phase: 'transition' })
        this.startAttackerPhase()
      },
      () => {
        screen.destroy()
        this.onMainMenu?.(winner, finishedRounds)
      },
    )
    screen.mount()
  }

  runAttackerRound(
    defenderReplays: DefenderReplayData[],
    onGoal: (replay: ReplayData) => void,
    onHit: () => void,
    onLiveFrame?: (x: number, y: number, facing: 1 | -1) => void,
    onHudUpdate?: (s: AttackerHudUpdate) => void,
    onEffect?: (e: EffectEvent) => void,
    onTimerTick?: (seconds: number) => void,
  ) {
    if (!this.mapData) return
    const scene = new AttackerScene(
      this.app,
      this.mapData,
      defenderReplays,
      this.matchLives,
      this.recordHit,
      (replay) => { scene.destroy(); onGoal(replay) },
      () => { scene.destroy(); onHit() },
      onLiveFrame,
      onHudUpdate,
      ATTACKER_TIME_LIMIT_MS,
      onEffect,
      onTimerTick,
    )
    scene.mount()
  }

  runDefenderRound(
    attackerReplay: ReplayData,
    onComplete: (defReplay: DefenderReplayData, defenderWon: boolean) => void,
    onLiveFrame?: (x: number, y: number, facing: 1 | -1) => void,
    onLiveShot?: (startX: number, startY: number, vx: number, vy: number) => void,
    onHudUpdate?: (s: DefenderHudUpdate) => void,
    onEffect?: (e: EffectEvent) => void,
  ) {
    if (!this.mapData) return
    const scene = new DefenderScene(
      this.app,
      this.mapData,
      attackerReplay,
      this.matchLives,
      (defReplay, defenderWon) => { scene.destroy(); onComplete(defReplay, defenderWon) },
      onLiveFrame,
      onLiveShot,
      onHudUpdate,
      onEffect,
    )
    scene.mount()
  }

  startSpectator(attackerReplay: ReplayData | null): {
    updateLiveFrame: (x: number, y: number, facing: 1 | -1) => void
    addLiveShotArrow: (startX: number, startY: number, vx: number, vy: number) => void
    playEffect: (e: EffectEvent) => void
    stop: () => void
  } {
    if (!this.mapData) {
      return {
        updateLiveFrame: () => {}, addLiveShotArrow: () => {}, playEffect: () => {}, stop: () => {},
      }
    }
    const scene = new SpectatorScene(this.app, this.mapData, attackerReplay)
    scene.mount()
    return {
      updateLiveFrame: (x, y, facing) => scene.updateLiveFrame(x, y, facing),
      addLiveShotArrow: (startX, startY, vx, vy) => scene.addLiveShotArrow(startX, startY, vx, vy),
      playEffect: (e) => scene.playEffect(e),
      stop: () => scene.destroy(),
    }
  }

  showYourTurn(onDone: () => void) {
    const cd = new CountdownOverlay(this.app, 'DEINE RUNDE', 3, onDone)
    cd.mount()
  }

  destroy() {
    this.app.destroy()
  }
}
