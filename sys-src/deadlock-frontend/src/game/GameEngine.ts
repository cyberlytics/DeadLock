import { Application } from 'pixi.js'
import type { TileMapData, ReplayData, DefenderReplayData } from './types'
import { AttackerScene } from './scenes/AttackerScene'
import type { AttackerHudUpdate } from './scenes/AttackerScene'
import { DefenderScene } from './scenes/DefenderScene'
import type { DefenderHudUpdate } from './scenes/DefenderScene'
import { CountdownOverlay } from './ui/CountdownOverlay'
import { WinScreen } from './ui/WinScreen'

// Vite löst diesen Glob einmalig beim Build auf — alle Map-JSONs werden als lazy chunks gebündelt
const mapModules = import.meta.glob<{ default: TileMapData }>('../assets/maps/*.json')

export const ROUNDS_TO_WIN = 4

export interface GameHudUpdate {
  phase: 'attacker' | 'defender'
  defender?: DefenderHudUpdate
  attacker?: AttackerHudUpdate
}

export class GameEngine {
  private app: Application
  private canvas: HTMLCanvasElement
  private mapData: TileMapData | null = null

  private defenderReplays: DefenderReplayData[] = []
  private roundsCompleted = 0
  private activeDefenderScene: DefenderScene | null = null

  private onProgress:  ((completed: number) => void) | null = null
  private onMainMenu:  (() => void) | null = null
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
    if (!loader) throw new Error(`Unknown map: ${mapId}`)
    const mod = await loader()
    this.mapData = mod.default
  }

  start(
    onProgress?: (completed: number) => void,
    onMainMenu?: () => void,
    onHud?: (s: GameHudUpdate) => void,
  ) {
    if (!this.mapData) return
    this.onProgress = onProgress ?? null
    this.onMainMenu = onMainMenu ?? null
    this.onHud      = onHud      ?? null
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
      (hud) => this.onHud?.({ phase: 'attacker', attacker: hud }),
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
        this.activeDefenderScene = null

        if (defenderWon) {
          this.startAttackerPhase()
        } else {
          const cd = new CountdownOverlay(this.app, 'NEUE PHASE', 3, () => {
            this.startAttackerPhase()
          })
          cd.mount()
        }
      },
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

  destroy() {
    this.app.destroy()
  }
}
