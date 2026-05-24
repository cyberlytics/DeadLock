import { Container, Graphics, Text } from 'pixi.js'
import type { TileMapData } from '../types'
import { TILE_SIZE, TileType } from '../types'

/**
 * Rendert eine Map-JSON als Pixi-Grafik und stellt Kollisionsabfragen bereit.
 *
 * Tile-Typen (siehe TileType in types.ts):
 *   0 = AIR      — unsichtbar, keine Kollision
 *   1 = SOLID    — volle Wand, blockiert alle Seiten
 *   2 = PLATFORM — Einweg-Plattform, nur von oben begehbar
 *
 * Aufgabentrennung: TileMap ist nur Renderer + Kollision.
 * Physik (applyMovement) ruft isSolid() und isPlatform() auf.
 */
export class TileMap {
  readonly container = new Container()
  private data: TileMapData

  constructor(data: TileMapData) {
    this.data = data
    this.build()
  }

  private build() {
    // Alle Kacheln in einer einzigen Graphics-Instanz — performanter als ein Objekt pro Kachel
    const g = new Graphics()
    const rows = this.data.tiles.length
    const cols = this.data.tiles[0]?.length ?? 0

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const type = this.data.tiles[row][col]
        if (type === TileType.AIR) continue

        const x = col * TILE_SIZE
        const y = row * TILE_SIZE
        const isStart = col === this.data.startX && row === this.data.startY
        const isGoal  = col === this.data.goalX  && row === this.data.goalY

        if (type === TileType.SOLID) {
          this.drawSolid(g, x, y, isStart, isGoal, row, col)
        } else if (type === TileType.PLATFORM) {
          this.drawPlatform(g, x, y)
        }
      }
    }

    this.container.addChild(g)

    this.addLabel('S', this.data.startX, this.data.startY)
    this.addLabel('G', this.data.goalX,  this.data.goalY)

    // DEBUG: Tile-Typ-Nummer auf jeder Kachel — vor Release entfernen
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const type = this.data.tiles[row][col]
        if (type === TileType.AIR) continue
        this.addTileTypeLabel(type, col, row)
      }
    }
  }

  private drawSolid(
    g: Graphics,
    x: number, y: number,
    isStart: boolean, isGoal: boolean,
    row: number, col: number,
  ) {
    // Kachel-Körper: Design-System Farben
    const body = isStart ? 0x157055 : isGoal ? 0xB33333 : 0x2A2A28
    g.rect(x, y, TILE_SIZE, TILE_SIZE).fill(body)

    // Obere Highlight-Linie nur wenn die Kachel-Oberseite sichtbar ist
    const faceTop = row === 0 || this.data.tiles[row - 1]?.[col] !== TileType.SOLID
    if (faceTop) {
      const edge = isStart ? 0x1D9E75 : isGoal ? 0xE24B4A : 0x7F77DD
      g.rect(x, y, TILE_SIZE, 4).fill(edge)
    }

    // Sichtbarer Rahmen um den gesamten Block
    const border = isStart ? 0x1D9E75 : isGoal ? 0xE24B4A : 0x7F77DD
    g.rect(x, y, TILE_SIZE, TILE_SIZE)
      .stroke({ color: border, width: 2, alpha: 0.7 })
  }

  private drawPlatform(g: Graphics, x: number, y: number) {
    // Plattform: nur die obere Fläche wird gezeichnet (12px hoch)
    // Visuell klar erkennbar als "durchspringbar von unten"
    g.rect(x, y, TILE_SIZE, 12).fill(0x4A3B1A)
    g.rect(x, y, TILE_SIZE, 4).fill(0xFFAA44)  // orange Oberkante
  }

  private addLabel(text: string, tileX: number, tileY: number) {
    const label = new Text({
      text,
      style: {
        fill: '#F0EDE6',
        fontSize: 18,
        fontFamily: 'Space Mono, monospace',
        fontWeight: 'bold',
      },
    })
    label.anchor.set(0.5)
    label.x = tileX * TILE_SIZE + TILE_SIZE / 2
    label.y = tileY * TILE_SIZE + TILE_SIZE / 2 + 8
    this.container.addChild(label)
  }

  // DEBUG: Tile-Typ-Nummer klein in der oberen rechten Ecke jeder Kachel — vor Release entfernen
  private addTileTypeLabel(type: number, tileX: number, tileY: number) {
    const label = new Text({
      text: String(type),
      style: {
        fill: '#ffffff',
        fontSize: 11,
        fontFamily: 'Space Mono, monospace',
        fontWeight: 'bold',
      },
    })
    label.alpha = 0.55
    label.x = tileX * TILE_SIZE + TILE_SIZE - 4
    label.y = tileY * TILE_SIZE + 4
    label.anchor.set(1, 0)  // rechtsbündig oben
    this.container.addChild(label)
  }

  // Gibt true zurück für SOLID-Kacheln (blockiert von allen Seiten)
  isSolid(tileX: number, tileY: number): boolean {
    return this.getTile(tileX, tileY) === TileType.SOLID
  }

  // Gibt true zurück für PLATFORM-Kacheln (nur von oben begehbar)
  isPlatform(tileX: number, tileY: number): boolean {
    return this.getTile(tileX, tileY) === TileType.PLATFORM
  }

  private getTile(tileX: number, tileY: number): number {
    if (tileY < 0 || tileY >= this.data.tiles.length) return TileType.AIR
    if (tileX < 0 || tileX >= this.data.tiles[tileY].length) return TileType.AIR
    return this.data.tiles[tileY][tileX]
  }

  get startPosition() {
    return { x: this.data.startX * TILE_SIZE, y: this.data.startY * TILE_SIZE }
  }

  get goalPosition() {
    return { x: this.data.goalX * TILE_SIZE, y: this.data.goalY * TILE_SIZE }
  }
}
