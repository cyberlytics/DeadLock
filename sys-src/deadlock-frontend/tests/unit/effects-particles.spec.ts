import { describe, it, expect } from 'vitest'
import { updateParticles, particleAlpha } from '@/game/effects/particles'
import type { Particle } from '@/game/effects/particles'

function makeParticle(overrides: Partial<Particle> = {}): Particle {
  return {
    x: 100,
    y: 50,
    vx: 0,
    vy: 0,
    size: 4,
    color: 0xe24b4a,
    ageMs: 0,
    lifeMs: 500,
    gravity: 0,
    ...overrides,
  }
}

describe('updateParticles', () => {
  it('integrates position from velocity (px/s) over the tick', () => {
    const [p] = updateParticles([makeParticle({ vx: 100, vy: -40, lifeMs: 1000 })], 500)
    expect(p.x).toBeCloseTo(150)
    expect(p.y).toBeCloseTo(30)
  })

  it('applies gravity to the vertical velocity', () => {
    const [p] = updateParticles([makeParticle({ vy: 0, gravity: 600 })], 250)
    expect(p.vy).toBeCloseTo(150)
  })

  it('accumulates particle age', () => {
    const [p] = updateParticles([makeParticle()], 120)
    expect(p.ageMs).toBe(120)
  })

  it('removes particles whose lifetime is exhausted', () => {
    const ps = [
      makeParticle({ lifeMs: 100 }),
      makeParticle({ lifeMs: 500 }),
    ]
    const next = updateParticles(ps, 100)
    expect(next).toHaveLength(1)
    expect(next[0].lifeMs).toBe(500)
  })

  it('does not mutate the input particles', () => {
    const p = makeParticle({ vx: 100 })
    updateParticles([p], 500)
    expect(p.x).toBe(100)
    expect(p.ageMs).toBe(0)
  })
})

describe('particleAlpha', () => {
  it('is fully opaque at birth', () => {
    expect(particleAlpha(makeParticle())).toBe(1)
  })

  it('fades linearly to half opacity at half life', () => {
    expect(particleAlpha(makeParticle({ ageMs: 250, lifeMs: 500 }))).toBeCloseTo(0.5)
  })

  it('clamps at zero past the end of life', () => {
    expect(particleAlpha(makeParticle({ ageMs: 600, lifeMs: 500 }))).toBe(0)
  })
})
