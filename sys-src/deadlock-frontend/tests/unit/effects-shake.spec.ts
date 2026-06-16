import { describe, it, expect } from 'vitest'
import { createShake, updateShake, shakeOffset } from '@/game/effects/shake'

describe('createShake', () => {
  it('starts at age zero with the requested magnitude and duration', () => {
    expect(createShake(6, 200)).toEqual({ magnitude: 6, durationMs: 200, ageMs: 0 })
  })
})

describe('updateShake', () => {
  it('advances the age by the tick delta', () => {
    const s = updateShake(createShake(6, 200), 50)
    expect(s).not.toBeNull()
    expect(s!.ageMs).toBe(50)
  })

  it('does not mutate the input state', () => {
    const before = createShake(6, 200)
    updateShake(before, 50)
    expect(before.ageMs).toBe(0)
  })

  it('returns null once the duration is exhausted', () => {
    expect(updateShake(createShake(6, 200), 200)).toBeNull()
    expect(updateShake(createShake(6, 200), 999)).toBeNull()
  })
})

describe('shakeOffset', () => {
  it('is deterministic for the same state', () => {
    const s = { magnitude: 10, durationMs: 1000, ageMs: 333 }
    expect(shakeOffset(s)).toEqual(shakeOffset(s))
  })

  it('stays within a linearly decaying envelope', () => {
    for (let t = 0; t <= 1000; t += 25) {
      const o = shakeOffset({ magnitude: 10, durationMs: 1000, ageMs: t })
      const amp = 10 * (1 - t / 1000)
      expect(Math.abs(o.x)).toBeLessThanOrEqual(amp + 1e-9)
      expect(Math.abs(o.y)).toBeLessThanOrEqual(amp + 1e-9)
    }
  })

  it('decays to exactly {0, 0} at the end of the duration', () => {
    expect(shakeOffset({ magnitude: 10, durationMs: 200, ageMs: 200 })).toEqual({ x: 0, y: 0 })
  })

  it('clamps to {0, 0} past the duration (defensive)', () => {
    expect(shakeOffset({ magnitude: 10, durationMs: 200, ageMs: 500 })).toEqual({ x: 0, y: 0 })
  })
})
