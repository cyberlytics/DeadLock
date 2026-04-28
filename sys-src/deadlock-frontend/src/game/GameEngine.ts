import { Application } from 'pixi.js'
import type { GameMode, ReplayData, TileMapData } from './types'
import { AttackerScene } from './scenes/AttackerScene'
import { DefenderScene } from './scenes/DefenderScene'

type GameEvent = 'phase-change' | 'round-change' | 'score-update' | 'match-end'

// Resolved once at module load — Vite bundles only files that match this literal pattern
const mapModules = import.meta.glob<{ default: TileMapData }>('../assets/maps/*.json')

export class GameEngine {
  private app: Application
  private canvas: HTMLCanvasElement
  private readonly mode: GameMode  // used by online phase routing (future)
  private listeners = new Map<GameEvent, Array<(data: unknown) => void>>()
  private currentRound = 1
  private totalRounds = 5
  private score = { player1: 0, player2: 0 }
  private currentReplay: ReplayData | null = null
  private mapData: TileMapData | null = null

  constructor(canvas: HTMLCanvasElement, mode: GameMode) {
    this.app = new Application()
    this.canvas = canvas
    this.mode = mode
  }

  async init() {
    await this.app.init({ canvas: this.canvas, resizeTo: window, background: 0x1A1A18 })
  }

  on(event: GameEvent, cb: (data: unknown) => void) {
    const list = this.listeners.get(event) ?? []
    list.push(cb)
    this.listeners.set(event, list)
  }

  private emit(event: GameEvent, data: unknown) {
    this.listeners.get(event)?.forEach(cb => cb(data))
  }

  async loadMap(mapId: string) {
    const key = `../assets/maps/${mapId}.json`
    const loader = mapModules[key]
    if (!loader) throw new Error(`Unknown map: ${mapId}`)
    const mod = await loader()
    this.mapData = mod.default
  }

  start() {
    this.startAttackerPhase()
  }

  private startAttackerPhase() {
    if (!this.mapData) return
    this.emit('phase-change', 'attacker')
    const scene = new AttackerScene(this.app, this.mapData)
    scene.onComplete((replay) => {
      this.currentReplay = replay
      this.startDefenderPhase()
    })
    scene.mount()
  }

  private startDefenderPhase() {
    if (!this.mapData || !this.currentReplay) return
    this.emit('phase-change', 'defender')
    const scene = new DefenderScene(this.app, this.mapData, this.currentReplay)
    scene.onComplete((defenderWon) => {
      if (defenderWon) {
        this.score.player2++
      } else {
        this.score.player1++
      }
      this.emit('score-update', { ...this.score })
      this.advanceRound()
    })
    scene.mount()
  }

  private advanceRound() {
    if (this.currentRound >= this.totalRounds) {
      this.emit('match-end', this.score)
      return
    }
    this.currentRound++
    this.emit('round-change', this.currentRound)
    this.startAttackerPhase()
  }

  destroy() {
    this.app.destroy()
  }
}
