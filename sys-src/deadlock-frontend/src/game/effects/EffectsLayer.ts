import { Graphics } from 'pixi.js'
import type { Container } from 'pixi.js'
import { updateParticles, particleAlpha } from './particles'
import type { Particle } from './particles'
import { particlesForEffect } from './presets'
import { createShake, updateShake, shakeOffset } from './shake'
import type { ShakeState } from './shake'
import type { EffectEvent } from '../types'

/**
 * Dünner Pixi-Adapter über der puren Partikel-/Shake-Simulation: ein einziges
 * Graphics-Objekt im worldContainer, das pro Frame alle Partikel als Retro-Quadrate
 * neu zeichnet. Die Logik selbst (particles/shake/presets) ist unit-getestet.
 */
export class EffectsLayer {
  private graphics = new Graphics()
  private particles: Particle[] = []
  private shakeState: ShakeState | null = null
  private onEffect: ((e: EffectEvent) => void) | null = null

  constructor(worldContainer: Container, onEffect?: (e: EffectEvent) => void) {
    worldContainer.addChild(this.graphics)
    this.onEffect = onEffect ?? null
  }

  /**
   * Spielt einen Effekt lokal ab UND meldet ihn an den optionalen Broadcast-Hook
   * (für Live-Streaming zum Spectator). Geht durch `particlesForEffect`, damit
   * Sender und Empfänger garantiert dieselben Partikel sehen.
   */
  playEffect(e: EffectEvent) {
    this.particles.push(...particlesForEffect(e))
    this.onEffect?.(e)
  }

  /**
   * Spielt einen Effekt nur lokal ab (kein Broadcast). Wird vom Spectator
   * verwendet, wenn er einen vom Gegner empfangenen Effekt rendert — sonst
   * würde derselbe Effekt rebroadcastet.
   */
  playEffectLocal(e: EffectEvent) {
    this.particles.push(...particlesForEffect(e))
  }

  shake(magnitude: number, durationMs: number) {
    this.shakeState = createShake(magnitude, durationMs)
  }

  /** Direkt-Emit roher Partikel (z.B. von Helper-Methoden mit ad-hoc Anpassungen). */
  emit(ps: Particle[]) {
    this.particles.push(...ps)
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
