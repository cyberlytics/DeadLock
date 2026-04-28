import { Container, Graphics } from 'pixi.js'
import type { CharacterAction } from '../types'

const VIOLET = { body: 0x7F77DD, dark: 0x5B54A8, visor: 0xC8C4F4, accent: 0xF0EDE6 }
const TEAL   = { body: 0x1D9E75, dark: 0x157055, visor: 0x7DDDBE, accent: 0xF0EDE6 }

export class PlayerSprite {
  readonly container = new Container()
  private g = new Graphics()
  private t = 0
  private colors: typeof VIOLET

  constructor(variant: 'violet' | 'teal' = 'violet', public ghost = false) {
    this.colors = variant === 'violet' ? VIOLET : TEAL
    this.container.addChild(this.g)
    // Pivot at horizontal center so scale.x = ±1 flips correctly
    this.container.pivot.set(32, 0)
  }

  update(dt: number, action: CharacterAction, facing: 1 | -1) {
    this.t += dt
    const g = this.g
    const c = this.colors
    g.clear()

    this.container.scale.x = facing

    if (this.ghost) {
      this.container.alpha = 0.35 + Math.sin(this.t * 3) * 0.15
    }

    // Compute per-frame animation offsets from the SVG base coordinates
    let bob = 0       // whole-body vertical shift
    let armOff = 0    // left-arm Y offset (right arm mirrors)
    let legL = 0      // left-leg Y offset
    let legR = 0      // right-leg Y offset

    switch (action) {
      case 'idle':
        bob = Math.sin(this.t * 2) * 2
        break
      case 'run':
        bob    = Math.abs(Math.sin(this.t * 8)) * -2
        armOff = Math.sin(this.t * 8) * 6
        legL   = Math.sin(this.t * 8) * 8
        legR   = -legL
        break
      case 'jump':
        bob    = -3
        legL   = -6
        legR   = -6
        armOff = -4
        break
      case 'fall':
        bob    = 3
        legL   = 4
        legR   = 4
        armOff = 4
        break
      case 'dash':
        bob    = -1
        armOff = -8
        break
    }

    // ── Antenna ───────────────────────────────────────────────────
    g.rect(30, 0 + bob, 4, 6).fill(c.body)
    g.rect(29, 0 + bob, 6, 3).fill(c.dark)

    // ── Head ─────────────────────────────────────────────────────
    g.rect(14, 4 + bob, 36, 22).fill(c.body)

    // ── Visor (pulsing when ghost) ────────────────────────────────
    if (this.ghost) {
      const a = 0.4 + Math.sin(this.t * 4) * 0.4
      g.rect(16, 12 + bob, 32, 8).fill({ color: c.visor, alpha: a })
    } else {
      g.rect(16, 12 + bob, 32, 8).fill(c.visor)
    }

    // ── Torso ─────────────────────────────────────────────────────
    g.rect(16, 24 + bob, 32, 24).fill(c.body)

    // ── Belt ─────────────────────────────────────────────────────
    g.rect(16, 40 + bob, 32, 4).fill(c.dark)

    // ── Arms ─────────────────────────────────────────────────────
    g.rect(8,  25 + bob + armOff,  9, 18).fill(c.body)
    g.rect(47, 25 + bob - armOff,  9, 18).fill(c.body)

    // ── Legs ─────────────────────────────────────────────────────
    g.rect(19, 46 + bob + legL, 9, 16).fill(c.dark)
    g.rect(34, 46 + bob + legR, 9, 16).fill(c.dark)

    // ── Boots ────────────────────────────────────────────────────
    g.rect(19, 58 + bob + legL, 9, 4).fill(c.accent)
    g.rect(34, 58 + bob + legR, 9, 4).fill(c.accent)

    // ── Dash trail (behind the character in local space) ──────────
    if (action === 'dash') {
      g.rect(-12, 20 + bob, 12, 40).fill({ color: c.body, alpha: 0.25 })
      g.rect(-22, 26 + bob, 10, 28).fill({ color: c.body, alpha: 0.12 })
    }

    // ── Ghost dashed outline ──────────────────────────────────────
    if (this.ghost) {
      g.rect(12, 2 + bob, 40, 62).stroke({ color: c.visor, width: 1.5, alpha: 0.5 })
    }
  }
}
