import { Application } from 'pixi.js'
import type { TileMapData } from './types'
import { AttackerScene } from './scenes/AttackerScene'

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
    const scene = new AttackerScene(this.app, this.mapData)
    scene.mount()
  }

  destroy() {
    this.app.destroy()
  }
}
