import { describe, it, expect } from 'vitest'
import {
  createPhaseTimer,
  tickPhaseTimer,
  isTimerCritical,
  displaySeconds,
} from '@/game/attacker/phase-timer'
import { ATTACKER_TIME_LIMIT_MS } from '@/game/types'

describe('createPhaseTimer', () => {
  it('starts with the full limit and not expired', () => {
    expect(createPhaseTimer(60_000)).toEqual({ remainingMs: 60_000, expired: false })
  })
})

describe('tickPhaseTimer', () => {
  it('reduces the remaining time by the tick delta', () => {
    const s = tickPhaseTimer(createPhaseTimer(60_000), 16)
    expect(s.remainingMs).toBe(59_984)
    expect(s.expired).toBe(false)
  })

  it('does not mutate the input state', () => {
    const before = createPhaseTimer(60_000)
    tickPhaseTimer(before, 500)
    expect(before).toEqual({ remainingMs: 60_000, expired: false })
  })

  it('clamps at zero and sets expired when the limit is overshot', () => {
    const s = tickPhaseTimer(createPhaseTimer(100), 250)
    expect(s.remainingMs).toBe(0)
    expect(s.expired).toBe(true)
  })

  it('expires exactly when remaining hits zero', () => {
    const s = tickPhaseTimer(createPhaseTimer(100), 100)
    expect(s.remainingMs).toBe(0)
    expect(s.expired).toBe(true)
  })

  it('stays expired at zero on further ticks (idempotent)', () => {
    const expired = tickPhaseTimer(createPhaseTimer(100), 250)
    expect(tickPhaseTimer(expired, 16)).toEqual({ remainingMs: 0, expired: true })
  })
})

describe('isTimerCritical', () => {
  it('is critical at exactly the threshold', () => {
    expect(isTimerCritical({ remainingMs: 10_000, expired: false }, 10_000)).toBe(true)
  })

  it('is not critical just above the threshold', () => {
    expect(isTimerCritical({ remainingMs: 10_001, expired: false }, 10_000)).toBe(false)
  })

  it('defaults to a 10s threshold', () => {
    expect(isTimerCritical({ remainingMs: 9_500, expired: false })).toBe(true)
    expect(isTimerCritical({ remainingMs: 30_000, expired: false })).toBe(false)
  })
})

describe('displaySeconds', () => {
  it('rounds up to the next full second (59 999 ms reads as 60)', () => {
    expect(displaySeconds(60_000)).toBe(60)
    expect(displaySeconds(59_999)).toBe(60)
    expect(displaySeconds(1)).toBe(1)
  })

  it('reads zero only at exactly zero', () => {
    expect(displaySeconds(0)).toBe(0)
  })
})

describe('ATTACKER_TIME_LIMIT_MS', () => {
  it('is one minute', () => {
    expect(ATTACKER_TIME_LIMIT_MS).toBe(60_000)
  })
})
