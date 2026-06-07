import { describe, it, expect } from '@jest/globals'
import { kFactor, updatedElo, bayesianWinRate, INITIAL_ELO } from '../../src/services/elo'

describe('kFactor', () => {
  it('returns 40 for a brand-new player (0 games)', () => {
    expect(kFactor(0)).toBe(40)
  })

  it('returns 40 for 19 games (still provisional)', () => {
    expect(kFactor(19)).toBe(40)
  })

  it('returns 20 starting at 20 games', () => {
    expect(kFactor(20)).toBe(20)
  })

  it('returns 20 for 99 games', () => {
    expect(kFactor(99)).toBe(20)
  })

  it('returns 10 starting at 100 games (veteran)', () => {
    expect(kFactor(100)).toBe(10)
  })
})

describe('updatedElo', () => {
  it('increases ELO after a win', () => {
    expect(updatedElo(INITIAL_ELO, 0, true)).toBeGreaterThan(INITIAL_ELO)
  })

  it('decreases ELO after a loss', () => {
    expect(updatedElo(INITIAL_ELO, 0, false)).toBeLessThan(INITIAL_ELO)
  })

  it('is symmetric at baseline ELO — win gain equals loss drop', () => {
    const gain = updatedElo(INITIAL_ELO, 0, true) - INITIAL_ELO
    const drop = INITIAL_ELO - updatedElo(INITIAL_ELO, 0, false)
    expect(gain).toBe(drop)
  })

  it('applies a larger delta for provisional players than for veterans', () => {
    const provisionalGain = updatedElo(INITIAL_ELO, 5, true) - INITIAL_ELO
    const veteranGain = updatedElo(INITIAL_ELO, 150, true) - INITIAL_ELO
    expect(provisionalGain).toBeGreaterThan(veteranGain)
  })

  it('returns a rounded integer', () => {
    const result = updatedElo(INITIAL_ELO, 10, true)
    expect(Number.isInteger(result)).toBe(true)
  })
})

describe('bayesianWinRate', () => {
  it('returns 0.5 with no games played', () => {
    expect(bayesianWinRate(0, 0)).toBeCloseTo(0.5)
  })

  it('dampens a perfect win rate when game count is low', () => {
    const wr = bayesianWinRate(3, 3)
    expect(wr).toBeLessThan(1)
    expect(wr).toBeGreaterThan(0.5)
  })

  it('converges toward the real win rate with many games', () => {
    expect(bayesianWinRate(60, 100)).toBeCloseTo(0.6, 1)
  })

  it('is always between 0 and 1 exclusive', () => {
    expect(bayesianWinRate(0, 50)).toBeGreaterThan(0)
    expect(bayesianWinRate(50, 50)).toBeLessThan(1)
  })
})
