import { describe, it, expect } from 'vitest'
import { particlesForEffect } from '@/game/effects/presets'
import type { EffectEvent } from '@/game/types'

// Deterministischer Rand für reproduzierbare Partikel-Counts/Farben
const rand = () => 0.5

describe('particlesForEffect — kind dispatch', () => {
  it.each<EffectEvent['kind']>([
    'hit-burst',
    'double-jump',
    'goal-sparkle',
    'placement-dust',
    'arrow-spark',
    'obstacle-slam',
  ])('returns a non-empty particle list for %s', (kind) => {
    const ps = particlesForEffect({ kind, x: 100, y: 50 }, rand)
    expect(ps.length).toBeGreaterThan(0)
    for (const p of ps) {
      expect(p.lifeMs).toBeGreaterThan(0)
      expect(p.ageMs).toBe(0)
    }
  })

  it('muzzle-flash respects the direction field', () => {
    const right = particlesForEffect({ kind: 'muzzle-flash', x: 0, y: 0, direction: 1 }, rand)
    const left  = particlesForEffect({ kind: 'muzzle-flash', x: 0, y: 0, direction: -1 }, rand)
    for (const p of right) expect(p.vx).toBeGreaterThan(0)
    for (const p of left)  expect(p.vx).toBeLessThan(0)
  })

  it('muzzle-flash without direction defaults to right (+1)', () => {
    const ps = particlesForEffect({ kind: 'muzzle-flash', x: 0, y: 0 }, rand)
    for (const p of ps) expect(p.vx).toBeGreaterThan(0)
  })

  it('arrow-spark mirrors horizontally when direction is -1 (arrow flew left)', () => {
    const right = particlesForEffect({ kind: 'arrow-spark', x: 0, y: 0, direction: 1 }, rand)
    const left  = particlesForEffect({ kind: 'arrow-spark', x: 0, y: 0, direction: -1 }, rand)
    // Each particle's vx flips sign between the two directions
    expect(right.length).toBe(left.length)
    for (let i = 0; i < right.length; i++) {
      expect(left[i].vx).toBeCloseTo(-right[i].vx)
    }
  })

  it('translates the particle origin to (x, y)', () => {
    const ps = particlesForEffect({ kind: 'hit-burst', x: 500, y: 300 }, rand)
    for (const p of ps) {
      // Burst-Center liegt am Emit-Punkt; einzelne Partikel haben am Spawn (age=0)
      // ihre x,y exakt am Center (Geschwindigkeiten verteilen sie erst über die Zeit).
      expect(p.x).toBe(500)
      expect(p.y).toBe(300)
    }
  })

  it('returns an empty array for an unknown kind (no crash on malformed socket data)', () => {
    const ps = particlesForEffect({ kind: 'unknown-effect' as never, x: 0, y: 0 }, rand)
    expect(ps).toEqual([])
  })
})
