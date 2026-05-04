import { Application } from 'pixi.js'
import type { TileMapData } from './types'
import { AttackerScene } from './scenes/AttackerScene'
import { DefenderScene } from './scenes/DefenderScene'

// Vite löst diesen Glob einmalig beim Build auf — alle Map-JSONs werden als lazy chunks gebündelt
const mapModules = import.meta.glob<{ default: TileMapData }>('../assets/maps/*.json')

export class GameEngine {
  private app: Application
  private canvas: HTMLCanvasElement
  private mapData: TileMapData | null = null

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
    const mapData = this.mapData

    const attackerScene = new AttackerScene(this.app, mapData, (replay) => {
      attackerScene.destroy()

      const defenderScene = new DefenderScene(this.app, mapData, replay, () => {
        defenderScene.destroy()
        // TODO: Ergebnis-Phase / nächste Runde
      })
      defenderScene.mount()
    })

    attackerScene.mount()
  }

  destroy() {
    this.app.destroy()
  }
}
