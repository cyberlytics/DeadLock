import { DEFAULT_GHOST_LIVES } from '../types'

export interface LivesState {
  remaining: number
  total: number
}

/**
 * Erzeugt einen Lebens-Zustand mit dem Default aus types.ts.
 * Eine Custom-Anzahl ist vorbereitet für US6 (Lebensanzahl pro Phase konfigurierbar).
 */
export function createLives(total: number = DEFAULT_GHOST_LIVES): LivesState {
  return { remaining: total, total }
}

export function takeHit(state: LivesState): LivesState {
  return { ...state, remaining: Math.max(0, state.remaining - 1) }
}

export function isEliminated(state: LivesState): boolean {
  return state.remaining <= 0
}
