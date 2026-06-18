import { describe, it, expect, beforeEach } from '@jest/globals'
import {
  findMatch,
  RANKED_REMATCH_WAIT_MS,
  STANDARD_MAPS,
  pickRandomStandardMap,
  type QueueEntry,
} from '../../src/services/matchmaking'
import {
  recentOpponents,
  recordOpponents,
  haveRecentlyPlayed,
} from '../../src/services/lobby-state'

// Predicate used when nobody has played anybody before.
const noHistory = () => false

function entry(userId: string, enqueuedAt: number): QueueEntry {
  return { userId, socketId: `socket-${userId}`, enqueuedAt }
}

describe('findMatch', () => {
  it('returns null for an empty queue', () => {
    expect(findMatch([], 0, noHistory)).toBeNull()
  })

  it('returns null when only one player is waiting', () => {
    expect(findMatch([entry('a', 0)], 1_000, noHistory)).toBeNull()
  })

  it('pairs two players who have never played each other', () => {
    const a = entry('a', 0)
    const b = entry('b', 100)
    const match = findMatch([a, b], 200, noHistory)
    expect(match).not.toBeNull()
    expect(match!.map(e => e.userId).sort()).toEqual(['a', 'b'])
  })

  it('does NOT rematch two recent opponents before the 2-minute wait elapses', () => {
    const a = entry('a', 0)
    const b = entry('b', 0)
    const recent = () => true
    const now = RANKED_REMATCH_WAIT_MS - 1
    expect(findMatch([a, b], now, recent)).toBeNull()
  })

  it('rematches two recent opponents once the longer-waiting one has waited 2 minutes', () => {
    const a = entry('a', 0)
    const b = entry('b', 0)
    const recent = () => true
    const now = RANKED_REMATCH_WAIT_MS
    const match = findMatch([a, b], now, recent)
    expect(match).not.toBeNull()
    expect(match!.map(e => e.userId).sort()).toEqual(['a', 'b'])
  })

  it('measures the wait from the longer-waiting (oldest) player', () => {
    const a = entry('a', 0) // waited the full window
    const b = entry('b', RANKED_REMATCH_WAIT_MS - 10) // only just joined
    const recent = () => true
    const match = findMatch([a, b], RANKED_REMATCH_WAIT_MS, recent)
    expect(match).not.toBeNull()
  })

  it('prefers a fresh opponent over a recent one', () => {
    // a & b are recent opponents; c is fresh. a (oldest) should pair with c.
    const a = entry('a', 0)
    const b = entry('b', 10)
    const c = entry('c', 20)
    const played = (x: string, y: string) =>
      (x === 'a' && y === 'b') || (x === 'b' && y === 'a')
    const match = findMatch([a, b, c], 1_000, played)
    expect(match).not.toBeNull()
    const ids = match!.map(e => e.userId)
    expect(ids).toContain('c')
    // the recent pair a-b must not be the result
    expect(ids.sort()).not.toEqual(['a', 'b'])
  })

  it('pairs the longest-waiting players first (fairness)', () => {
    const a = entry('a', 0)
    const b = entry('b', 50)
    const c = entry('c', 100)
    const match = findMatch([a, b, c], 1_000, noHistory)
    expect(match!.map(e => e.userId).sort()).toEqual(['a', 'b'])
  })

  it('still pairs all-recent players once the oldest has waited long enough', () => {
    const a = entry('a', 0)
    const b = entry('b', 10)
    const c = entry('c', 20)
    const allRecent = () => true
    const match = findMatch([a, b, c], RANKED_REMATCH_WAIT_MS, allRecent)
    expect(match!.map(e => e.userId).sort()).toEqual(['a', 'b'])
  })
})

describe('pickRandomStandardMap', () => {
  it('returns one of the standard maps', () => {
    expect(STANDARD_MAPS).toContain(pickRandomStandardMap())
  })

  it('uses the injected RNG to pick deterministically', () => {
    expect(pickRandomStandardMap(() => 0)).toBe(STANDARD_MAPS[0])
    expect(pickRandomStandardMap(() => 0.999)).toBe(STANDARD_MAPS[STANDARD_MAPS.length - 1])
  })

  it('offers more than one standard map so ranked maps actually vary', () => {
    expect(STANDARD_MAPS.length).toBeGreaterThan(1)
  })
})

describe('recentOpponents tracking', () => {
  beforeEach(() => recentOpponents.clear())

  it('records both players as opponents of each other', () => {
    recordOpponents('a', 'b')
    expect(haveRecentlyPlayed('a', 'b')).toBe(true)
    expect(haveRecentlyPlayed('b', 'a')).toBe(true)
  })

  it('reports no history for players who have not met', () => {
    recordOpponents('a', 'b')
    expect(haveRecentlyPlayed('a', 'c')).toBe(false)
  })

  it("keeps only the last 3 opponents in a player's own window", () => {
    recordOpponents('a', 'b')
    recordOpponents('a', 'c')
    recordOpponents('a', 'd')
    recordOpponents('a', 'e') // pushes 'b' out of a's window
    expect(recentOpponents.get('a')).toEqual(['e', 'd', 'c'])
  })

  it('treats a pairing as recent if EITHER player still has the other in window', () => {
    // a moved past b, but b has only ever played a → still a rematch for b.
    recordOpponents('a', 'b')
    recordOpponents('a', 'c')
    recordOpponents('a', 'd')
    recordOpponents('a', 'e')
    expect(haveRecentlyPlayed('a', 'b')).toBe(true)
  })

  it('becomes fresh again only once both players drop the other from their window', () => {
    recordOpponents('a', 'b')
    // a plays 3 others → b leaves a's window
    recordOpponents('a', 'c')
    recordOpponents('a', 'd')
    recordOpponents('a', 'e')
    // b plays 3 others → a leaves b's window
    recordOpponents('b', 'f')
    recordOpponents('b', 'g')
    recordOpponents('b', 'h')
    expect(haveRecentlyPlayed('a', 'b')).toBe(false)
  })
})
