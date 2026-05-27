import { Graphics } from 'pixi.js'
import { TILE_SIZE } from '../types'

// Statische Falle: dunkelrote Basis + drei Zacken nach oben. Wird absolut in Weltkoordinaten platziert.
export function drawTrapGraphic(tileX: number, tileY: number): Graphics {
  const g = new Graphics()
  const baseX = tileX * TILE_SIZE
  const baseY = tileY * TILE_SIZE
  g.rect(baseX, baseY + TILE_SIZE - 8, TILE_SIZE, 8).fill(0x661111)
  const spikes = 3
  for (let i = 0; i < spikes; i++) {
    const x0 = baseX + (i * TILE_SIZE) / spikes + 4
    const x1 = x0 + TILE_SIZE / spikes - 8
    const yBase = baseY + TILE_SIZE - 8
    const xTip = (x0 + x1) / 2
    const yTip = baseY + 8
    g.poly([x0, yBase, x1, yBase, xTip, yTip]).fill(0xCC2222)
  }
  return g
}

// Beweglicher Stein-Block (Thwomp-Stil) — der Aufrufer setzt graphic.x / graphic.y pro Frame.
export function drawObstacleGraphic(): Graphics {
  const g = new Graphics()
  g.rect(0, 0, TILE_SIZE, TILE_SIZE).fill(0x555550)
  g.rect(0, 0, TILE_SIZE, 6).fill(0x77776A)
  g.rect(0, 0, 6, TILE_SIZE).fill(0x77776A)
  g.rect(TILE_SIZE - 6, 0, 6, TILE_SIZE).fill(0x33332E)
  g.rect(0, TILE_SIZE - 6, TILE_SIZE, 6).fill(0x33332E)
  g.circle(TILE_SIZE * 0.35, TILE_SIZE * 0.45, 4).fill(0xFFFFFF)
  g.circle(TILE_SIZE * 0.65, TILE_SIZE * 0.45, 4).fill(0xFFFFFF)
  g.circle(TILE_SIZE * 0.35, TILE_SIZE * 0.45, 2).fill(0x000000)
  g.circle(TILE_SIZE * 0.65, TILE_SIZE * 0.45, 2).fill(0x000000)
  return g
}
