export interface PhaseTimerState {
  remainingMs: number
  expired: boolean
}

export function createPhaseTimer(limitMs: number): PhaseTimerState {
  return { remainingMs: limitMs, expired: false }
}

export function tickPhaseTimer(s: PhaseTimerState, deltaMS: number): PhaseTimerState {
  const remainingMs = Math.max(0, s.remainingMs - deltaMS)
  return { remainingMs, expired: remainingMs === 0 }
}

export function isTimerCritical(s: PhaseTimerState, thresholdMs = 10_000): boolean {
  return s.remainingMs <= thresholdMs
}

/** Restzeit als ganze Sekunden, aufgerundet — 59 999 ms zeigt noch „60". */
export function displaySeconds(remainingMs: number): number {
  return Math.ceil(remainingMs / 1000)
}
