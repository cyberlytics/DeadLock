// Deterministischer Screen-Shake: Sinus/Cosinus-Wobble mit linear abklingender
// Amplitude — endet exakt auf {0, 0}, damit die Kamera nie versetzt stehen bleibt.
export interface ShakeState {
  magnitude: number
  durationMs: number
  ageMs: number
}

export function createShake(magnitude: number, durationMs: number): ShakeState {
  return { magnitude, durationMs, ageMs: 0 }
}

export function updateShake(s: ShakeState, dtMs: number): ShakeState | null {
  const ageMs = s.ageMs + dtMs
  if (ageMs >= s.durationMs) return null
  return { ...s, ageMs }
}

export function shakeOffset(s: ShakeState): { x: number; y: number } {
  const progress = Math.min(1, s.ageMs / s.durationMs)
  const amp = s.magnitude * (1 - progress)
  if (amp === 0) return { x: 0, y: 0 }
  return {
    x: Math.sin(s.ageMs * 0.055) * amp,
    y: Math.cos(s.ageMs * 0.047) * amp,
  }
}
