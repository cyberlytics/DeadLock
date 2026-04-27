import { Container, Graphics } from 'pixi.js'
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
    for (let row = 0; row < this.data.tiles.length; row++) {
      for (let col = 0; col < this.data.tiles[row].length; col++) {
        if (this.data.tiles[row][col] === 1) {
          g.rect(col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE).fill(0x555555)
        }
      }
    }
    this.container.addChild(g)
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
