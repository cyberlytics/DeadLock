import { Application } from 'pixi.js'
import type { TileMapData, ReplayData, DefenderReplayData } from './types'
import { AttackerScene } from './scenes/AttackerScene'
import { DefenderScene } from './scenes/DefenderScene'
import { SpectatorScene } from './scenes/SpectatorScene'
import { CountdownOverlay } from './ui/CountdownOverlay'
import { WinScreen } from './ui/WinScreen'

// Vite löst diesen Glob einmalig beim Build auf — alle Map-JSONs werden als lazy chunks gebündelt
const mapModules = import.meta.glob<{ default: TileMapData }>('../assets/maps/*.json')

export const ROUNDS_TO_WIN = 4

export class GameEngine {
  private app: Application
  private canvas: HTMLCanvasElement
  private mapData: TileMapData | null = null

  private defenderReplays: DefenderReplayData[] = []
  private roundsCompleted = 0

  private onProgress:  ((completed: number) => void) | null = null
  private onMainMenu:  (() => void) | null = null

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
    if (!loader) throw new Error(`Unknown map: ${mapId}`)
    const mod = await loader()
    this.mapData = mod.default
  }

  start(onProgress?: (completed: number) => void, onMainMenu?: () => void) {
    if (!this.mapData) return
    this.onProgress = onProgress ?? null
    this.onMainMenu = onMainMenu ?? null
    this.onProgress?.(0)
    this.startAttackerPhase()
  }

  private startAttackerPhase() {
    const attackerScene = new AttackerScene(
      this.app,
      this.mapData!,
      this.defenderReplays,
      (attackerReplay) => {
        attackerScene.destroy()
        this.roundsCompleted++
        this.onProgress?.(this.roundsCompleted)

        if (this.roundsCompleted >= ROUNDS_TO_WIN) {
          // Kein Spielerwechsel-Countdown beim Sieg des Angreifers
          this.showWinScreen('attacker')
        } else {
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
    )
    attackerScene.mount()
  }

  private startDefenderPhase(attackerReplay: ReplayData) {
    const defenderScene = new DefenderScene(
      this.app,
      this.mapData!,
      attackerReplay,
      (defReplay, defenderWon) => {
        this.defenderReplays.push(defReplay)
        defenderScene.destroy()

        if (defenderWon) {
          // Kein Countdown beim Treffer — direkt neue Angreifer-Phase
          this.startAttackerPhase()
        } else {
          const cd = new CountdownOverlay(this.app, 'NEUE PHASE', 3, () => {
            this.startAttackerPhase()
          })
          cd.mount()
        }
      },
    )
    defenderScene.mount()
  }

  private showWinScreen(winner: 'attacker' | 'defender') {
    const screen = new WinScreen(
      this.app,
      winner,
      () => {
        this.defenderReplays = []
        this.roundsCompleted = 0
        this.onProgress?.(0)
        screen.destroy()
        this.startAttackerPhase()
      },
      () => {
        screen.destroy()
        this.onMainMenu?.()
      },
    )
    screen.mount()
  }

  runAttackerRound(
    defenderReplays: DefenderReplayData[],
    onGoal: (replay: ReplayData) => void,
    onHit: () => void,
    onLiveFrame?: (x: number, y: number, facing: 1 | -1) => void,
  ) {
    if (!this.mapData) return
    const scene = new AttackerScene(
      this.app,
      this.mapData,
      defenderReplays,
      (replay) => { scene.destroy(); onGoal(replay) },
      () => { scene.destroy(); onHit() },
      onLiveFrame,
    )
    scene.mount()
  }

  runDefenderRound(
    attackerReplay: ReplayData,
    onComplete: (defReplay: DefenderReplayData, defenderWon: boolean) => void,
    onLiveFrame?: (x: number, y: number, facing: 1 | -1) => void,
    onLiveShot?: (startX: number, startY: number, vx: number, vy: number) => void,
  ) {
    if (!this.mapData) return
    const scene = new DefenderScene(
      this.app,
      this.mapData,
      attackerReplay,
      (defReplay, defenderWon) => { scene.destroy(); onComplete(defReplay, defenderWon) },
      onLiveFrame,
      onLiveShot,
    )
    scene.mount()
  }

  startSpectator(attackerReplay: ReplayData | null): {
    updateLiveFrame: (x: number, y: number, facing: 1 | -1) => void
    addLiveShotArrow: (startX: number, startY: number, vx: number, vy: number) => void
    stop: () => void
  } {
    if (!this.mapData) return { updateLiveFrame: () => {}, addLiveShotArrow: () => {}, stop: () => {} }
    const scene = new SpectatorScene(this.app, this.mapData, attackerReplay)
    scene.mount()
    return {
      updateLiveFrame: (x, y, facing) => scene.updateLiveFrame(x, y, facing),
      addLiveShotArrow: (startX, startY, vx, vy) => scene.addLiveShotArrow(startX, startY, vx, vy),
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
