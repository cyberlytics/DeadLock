import { describe, it, expect } from 'vitest'
import {
  EFFECT_PALETTE,
  hitBurst,
  doubleJumpPuff,
  goalSparkle,
  placementDust,
  muzzleFlash,
  arrowSpark,
  obstacleSlamDust,
} from '@/game/effects/presets'
import type { Particle } from '@/game/effects/particles'

// Deterministischer Zufall für reproduzierbare Assertions
const rand = () => 0.5

const allPresets: Array<[string, () => Particle[]]> = [
  ['hitBurst', () => hitBurst(100, 50, rand)],
  ['doubleJumpPuff', () => doubleJumpPuff(100, 50, rand)],
  ['goalSparkle', () => goalSparkle(100, 50, rand)],
  ['placementDust', () => placementDust(100, 50, rand)],
  ['muzzleFlash', () => muzzleFlash(100, 50, 1, rand)],
  ['arrowSpark', () => arrowSpark(100, 50, rand)],
  ['obstacleSlamDust', () => obstacleSlamDust(100, 50, rand)],
]

describe('effect presets', () => {
  it.each(allPresets)('%s emits particles with palette colors and positive lifetimes', (_n, make) => {
    const ps = make()
    expect(ps.length).toBeGreaterThanOrEqual(4)
    for (const p of ps) {
      expect(EFFECT_PALETTE).toContain(p.color)
      expect(p.lifeMs).toBeGreaterThan(0)
      expect(p.size).toBeGreaterThan(0)
      expect(p.ageMs).toBe(0)
    }
  })

  it.each(allPresets)('%s is deterministic for a fixed rand', (_n, make) => {
    expect(make()).toEqual(make())
  })

  it('hitBurst spreads particles in both horizontal directions', () => {
    const ps = hitBurst(100, 50, rand)
    expect(ps.some((p) => p.vx < 0)).toBe(true)
    expect(ps.some((p) => p.vx > 0)).toBe(true)
  })

  it('muzzleFlash biases all particles in the firing direction', () => {
    expect(muzzleFlash(100, 50, 1, rand).every((p) => p.vx > 0)).toBe(true)
    expect(muzzleFlash(100, 50, -1, rand).every((p) => p.vx < 0)).toBe(true)
  })

  it('goalSparkle particles rise (negative vy)', () => {
    expect(goalSparkle(100, 50, rand).every((p) => p.vy < 0)).toBe(true)
  })

  it('obstacleSlamDust kicks dust up and to both sides', () => {
    const ps = obstacleSlamDust(100, 50, rand)
    expect(ps.every((p) => p.vy <= 0)).toBe(true)
    expect(ps.some((p) => p.vx < 0)).toBe(true)
    expect(ps.some((p) => p.vx > 0)).toBe(true)
  })

  it('placementDust starts close to the placement point', () => {
    for (const p of placementDust(100, 50, rand)) {
      expect(Math.abs(p.x - 100)).toBeLessThanOrEqual(64)
      expect(Math.abs(p.y - 50)).toBeLessThanOrEqual(64)
    }
  })
})
