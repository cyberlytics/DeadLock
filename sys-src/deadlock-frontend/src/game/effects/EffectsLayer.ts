import { Graphics } from 'pixi.js'
import type { Container } from 'pixi.js'
import { updateParticles, particleAlpha } from './particles'
import type { Particle } from './particles'
import { createShake, updateShake, shakeOffset } from './shake'
import type { ShakeState } from './shake'

/**
 * Dünner Pixi-Adapter über der puren Partikel-/Shake-Simulation: ein einziges
 * Graphics-Objekt im worldContainer, das pro Frame alle Partikel als Retro-Quadrate
 * neu zeichnet. Die Logik selbst (particles/shake/presets) ist unit-getestet.
 */
export class EffectsLayer {
  private graphics = new Graphics()
  private particles: Particle[] = []
  private shakeState: ShakeState | null = null

  constructor(worldContainer: Container) {
    worldContainer.addChild(this.graphics)
  }

  emit(ps: Particle[]) {
    this.particles.push(...ps)
  }

  shake(magnitude: number, durationMs: number) {
    this.shakeState = createShake(magnitude, durationMs)
  }

  update(dtMs: number) {
    this.particles = updateParticles(this.particles, dtMs)
    if (this.shakeState) this.shakeState = updateShake(this.shakeState, dtMs)
    this.graphics.clear()
    for (const p of this.particles) {
      this.graphics
        .rect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
        .fill({ color: p.color, alpha: particleAlpha(p) })
    }
  }

  /** Aktueller Screen-Shake-Versatz — {0, 0} wenn kein Shake aktiv. */
  offset(): { x: number; y: number } {
    return this.shakeState ? shakeOffset(this.shakeState) : { x: 0, y: 0 }
  }
}
