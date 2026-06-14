import type { Particle } from './particles'
import type { EffectEvent } from '../types'

// Bestehende Spiel-Palette — Effekte dürfen ausschließlich diese Farben nutzen,
// damit die Retro-Optik konsistent bleibt.
export const EFFECT_PALETTE = [
  0xe24b4a, // Treffer-Rot
  0xff8844, // Orange
  0x7f77dd, // Akzent-Violett
  0xffcc66, // helles Gold
  0x77776a, // Staub-Grau
  0xa09acc, // helles Violett
  0xffcc00, // Gold
] as const

export type Rand = () => number

function particle(
  x: number, y: number, vx: number, vy: number,
  size: number, color: number, lifeMs: number, gravity: number,
): Particle {
  return { x, y, vx, vy, size, color, ageMs: 0, lifeMs, gravity }
}

/** Roter Treffer-Burst: Ring aus Splittern in alle Richtungen. */
export function hitBurst(x: number, y: number, rand: Rand = Math.random): Particle[] {
  const colors = [0xe24b4a, 0xff8844, 0xffcc66]
  const n = 12
  const ps: Particle[] = []
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * 2 * Math.PI + (rand() - 0.5) * 0.5
    const speed = 120 + rand() * 140
    ps.push(particle(
      x, y,
      Math.cos(angle) * speed, Math.sin(angle) * speed,
      2 + rand() * 3, colors[i % colors.length],
      300 + rand() * 200, 500,
    ))
  }
  return ps
}

/** Staub-Wölkchen unter den Füßen beim Double-Jump. */
export function doubleJumpPuff(x: number, y: number, rand: Rand = Math.random): Particle[] {
  const colors = [0x77776a, 0xa09acc]
  const n = 8
  const ps: Particle[] = []
  for (let i = 0; i < n; i++) {
    ps.push(particle(
      x, y,
      (i / (n - 1) - 0.5) * 130, 25 + rand() * 35,
      2 + rand() * 2, colors[i % colors.length],
      280 + rand() * 120, 60,
    ))
  }
  return ps
}

/** Aufsteigendes Funkeln am Ziel. */
export function goalSparkle(x: number, y: number, rand: Rand = Math.random): Particle[] {
  const colors = [0xffcc00, 0xffcc66, 0x7f77dd]
  const n = 14
  const ps: Particle[] = []
  for (let i = 0; i < n; i++) {
    ps.push(particle(
      x, y,
      (i / (n - 1) - 0.5) * 170, -(60 + rand() * 160 + (i % 5) * 25),
      2 + rand() * 3, colors[i % colors.length],
      450 + rand() * 250, 320,
    ))
  }
  return ps
}

/** Kurzer Staub beim Platzieren von Falle/Hindernis. */
export function placementDust(x: number, y: number, rand: Rand = Math.random): Particle[] {
  const colors = [0x77776a, 0xa09acc]
  const n = 10
  const ps: Particle[] = []
  for (let i = 0; i < n; i++) {
    ps.push(particle(
      x + (i / (n - 1) - 0.5) * 40, y + (rand() - 0.5) * 12,
      (i / (n - 1) - 0.5) * 70, -(12 + rand() * 40),
      2 + rand() * 2, colors[i % colors.length],
      300 + rand() * 150, 220,
    ))
  }
  return ps
}

/** Mündungsblitz beim Pfeil-Abschuss — geht in Schussrichtung. */
export function muzzleFlash(
  x: number, y: number, direction: 1 | -1, rand: Rand = Math.random,
): Particle[] {
  const colors = [0xffcc00, 0xff8844]
  const n = 6
  const ps: Particle[] = []
  for (let i = 0; i < n; i++) {
    ps.push(particle(
      x, y,
      direction * (160 + rand() * 220 + i * 15), (i / (n - 1) - 0.5) * 80,
      2 + rand() * 2, colors[i % colors.length],
      120 + rand() * 100, 0,
    ))
  }
  return ps
}

/** Funken wenn ein Pfeil eine Wand trifft. */
export function arrowSpark(x: number, y: number, rand: Rand = Math.random): Particle[] {
  const colors = [0xffcc66, 0xff8844, 0xe24b4a]
  const n = 6
  const ps: Particle[] = []
  for (let i = 0; i < n; i++) {
    const angle = Math.PI + (i / (n - 1) - 0.5) * 1.6 + (rand() - 0.5) * 0.3
    const speed = 90 + rand() * 130
    ps.push(particle(
      x, y,
      Math.cos(angle) * speed, Math.sin(angle) * speed - 40,
      1.5 + rand() * 2, colors[i % colors.length],
      180 + rand() * 120, 450,
    ))
  }
  return ps
}

/** Staub-Stoß nach beiden Seiten, wenn das Hindernis unten aufschlägt. */
export function obstacleSlamDust(x: number, y: number, rand: Rand = Math.random): Particle[] {
  const colors = [0x77776a, 0xa09acc, 0xffcc66]
  const n = 10
  const ps: Particle[] = []
  for (let i = 0; i < n; i++) {
    ps.push(particle(
      x, y,
      (i / (n - 1) - 0.5) * 2 * 150, -(20 + rand() * 80),
      2 + rand() * 3, colors[i % colors.length],
      320 + rand() * 160, 380,
    ))
  }
  return ps
}

/**
 * Zentrale Auswahl: mappt ein `EffectEvent` auf den passenden Preset. Wird sowohl
 * lokal von den Scenes (über `EffectsLayer.playEffect`) als auch vom Spectator
 * benutzt, wenn ein Effekt vom Gegner über Socket reinkommt. Damit kann das
 * Streaming nie aus dem Tritt mit dem lokalen Rendering geraten.
 */
export function particlesForEffect(e: EffectEvent, rand: Rand = Math.random): Particle[] {
  switch (e.kind) {
    case 'hit-burst':       return hitBurst(e.x, e.y, rand)
    case 'double-jump':     return doubleJumpPuff(e.x, e.y, rand)
    case 'goal-sparkle':    return goalSparkle(e.x, e.y, rand)
    case 'placement-dust':  return placementDust(e.x, e.y, rand)
    case 'muzzle-flash':    return muzzleFlash(e.x, e.y, e.direction ?? 1, rand)
    case 'arrow-spark': {
      const ps = arrowSpark(e.x, e.y, rand)
      if (e.direction === -1) for (const p of ps) p.vx = -p.vx
      return ps
    }
    case 'obstacle-slam':   return obstacleSlamDust(e.x, e.y, rand)
    default:                return []
  }
}
