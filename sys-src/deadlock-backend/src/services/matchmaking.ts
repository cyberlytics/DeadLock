// Pure matchmaking logic for the ranked queue. No sockets, no wall-clock side
// effects: `now` and the recent-opponent predicate are injected so the core is
// fully deterministic and unit-testable.

// A waiting player must wait this long before being rematched against someone
// they have played in their last 3 games, when no fresh opponent is available.
export const RANKED_REMATCH_WAIT_MS = 120_000 // 2 minutes

export interface QueueEntry {
  userId: string
  socketId: string
  enqueuedAt: number
}

// Built-in maps shipped with the client (sys-src/deadlock-frontend/src/assets/maps).
// Ranked matches auto-assign one of these at random so players don't pick.
export const STANDARD_MAPS = ['cavern', 'flatland'] as const

export function pickRandomStandardMap(random: () => number = Math.random): string {
  return STANDARD_MAPS[Math.floor(random() * STANDARD_MAPS.length)]
}

/**
 * Selects the next pair to match from the ranked queue, or null if no pair
 * should be formed yet.
 *
 * Priority:
 *  1. Fresh opponents — the longest-waiting pair that has NOT played each other
 *     recently is matched immediately.
 *  2. Recent opponents — only when no fresh pair exists at all, and only once
 *     the longer-waiting member of the pair has waited `rematchWaitMs`.
 */
export function findMatch<T extends QueueEntry>(
  queue: T[],
  now: number,
  haveRecentlyPlayed: (a: string, b: string) => boolean,
  rematchWaitMs: number = RANKED_REMATCH_WAIT_MS,
): [T, T] | null {
  // Oldest first — fairness and makes queue[i] the longer-waiting of any pair.
  const sorted = [...queue].sort((a, b) => a.enqueuedAt - b.enqueuedAt)

  // Pass 1: prefer a pair of players who have not recently played each other.
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      if (!haveRecentlyPlayed(sorted[i].userId, sorted[j].userId)) {
        return [sorted[i], sorted[j]]
      }
    }
  }

  // Pass 2: no fresh pair exists — allow a rematch once the longer-waiting
  // member (sorted[i], enqueued earliest) has waited the full window.
  for (let i = 0; i < sorted.length; i++) {
    if (now - sorted[i].enqueuedAt < rematchWaitMs) continue
    for (let j = i + 1; j < sorted.length; j++) {
      return [sorted[i], sorted[j]]
    }
  }

  return null
}
