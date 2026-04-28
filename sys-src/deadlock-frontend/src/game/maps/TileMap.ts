import { Container, Graphics, Text } from 'pixi.js'
import type { TileMapData } from '../types'
import { TILE_SIZE } from '../types'

export class TileMap {
  readonly container = new Container()
  private data: TileMapData

  constructor(data: TileMapData) {
    this.data = data
    this.build()
  }

  private build() {
    const g = new Graphics()
    const rows = this.data.tiles.length
    const cols = this.data.tiles[0]?.length ?? 0

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (this.data.tiles[row][col] !== 1) continue

        const x = col * TILE_SIZE
        const y = row * TILE_SIZE
        const isStart = col === this.data.startX && row === this.data.startY
        const isGoal  = col === this.data.goalX  && row === this.data.goalY

        // Tile body
        const body = isStart ? 0x157055 : isGoal ? 0xB33333 : 0x2A2A28
        g.rect(x, y, TILE_SIZE, TILE_SIZE).fill(body)

        // Top highlight strip — only when this tile's top face is exposed
        const faceTop = row === 0 || this.data.tiles[row - 1]?.[col] !== 1
        if (faceTop) {
          const edge = isStart ? 0x1D9E75 : isGoal ? 0xE24B4A : 0x7F77DD
          g.rect(x, y, TILE_SIZE, 4).fill(edge)
        }

        // Subtle inner border
        g.rect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2)
          .stroke({ color: 0xFFFFFF, width: 1, alpha: 0.04 })
      }
    }

    this.container.addChild(g)

    // Start / Goal text labels
    this.addLabel('S', this.data.startX, this.data.startY)
    this.addLabel('G', this.data.goalX,  this.data.goalY)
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
    label.y = tileY * TILE_SIZE + TILE_SIZE / 2 + 8  // below top-edge strip
    this.container.addChild(label)
  }

  isSolid(tileX: number, tileY: number): boolean {
    if (tileY < 0 || tileY >= this.data.tiles.length) return false
    if (tileX < 0 || tileX >= this.data.tiles[tileY].length) return false
    return this.data.tiles[tileY][tileX] === 1
  }

  get startPosition() {
    return { x: this.data.startX * TILE_SIZE, y: this.data.startY * TILE_SIZE }
  }

  get goalPosition() {
    return { x: this.data.goalX * TILE_SIZE, y: this.data.goalY * TILE_SIZE }
  }
}
