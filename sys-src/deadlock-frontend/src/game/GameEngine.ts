import { Application } from 'pixi.js'
import type { TileMapData, ReplayData, DefenderReplayData } from './types'
import { AttackerScene } from './scenes/AttackerScene'
import { DefenderScene } from './scenes/DefenderScene'
import { CountdownOverlay } from './ui/CountdownOverlay'

// Vite löst diesen Glob einmalig beim Build auf — alle Map-JSONs werden als lazy chunks gebündelt
const mapModules = import.meta.glob<{ default: TileMapData }>('../assets/maps/*.json')

export class GameEngine {
  private app: Application
  private canvas: HTMLCanvasElement
  private mapData: TileMapData | null = null

  // Akkumulierte Verteidiger-Replays: jede Phase fügt eines hinzu
  // In späteren Phasen laufen alle als parallele Ghosts im Angreifer-Modus
  private defenderReplays: DefenderReplayData[] = []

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

  start() {
    if (!this.mapData) return
    this.startAttackerPhase()
  }

  // Angreifer-Phase: Spieler läuft zur Map, Bewegung wird aufgezeichnet.
  // Verteidiger-Ghosts aus allen vorigen Phasen laufen als Hindernisse mit.
  private startAttackerPhase() {
    const attackerScene = new AttackerScene(
      this.app,
      this.mapData!,
      this.defenderReplays,
      (attackerReplay) => {
        // Angreifer hat das Ziel erreicht → Verteidiger-Phase
        attackerScene.destroy()
        this.startDefenderPhase(attackerReplay)
      },
      () => {
        // Angreifer wurde getroffen → direkt neue Angreifer-Phase (kein Replay gespeichert)
        attackerScene.destroy()
        const cd = new CountdownOverlay(this.app, 'NEUE PHASE', 3, () => {
          this.startAttackerPhase()
        })
        cd.mount()
      },
    )
    attackerScene.mount()
  }

  // Verteidiger-Phase: Angreifer-Replay läuft als Ghost, Verteidiger ist steuerbar
  private startDefenderPhase(attackerReplay: ReplayData) {
    const defenderScene = new DefenderScene(
      this.app,
      this.mapData!,
      attackerReplay,
      (defReplay) => {
        // Verteidiger-Replay für alle folgenden Angreifer-Phasen aufheben
        this.defenderReplays.push(defReplay)
        defenderScene.destroy()
        const cd = new CountdownOverlay(this.app, 'NEUE PHASE', 3, () => {
          this.startAttackerPhase()
        })
        cd.mount()
      },
    )
    defenderScene.mount()
  }

  destroy() {
    this.app.destroy()
  }
}
