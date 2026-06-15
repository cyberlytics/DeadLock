// Reine Partikel-Simulation — keine PixiJS-Abhängigkeit, vollständig unit-testbar.
// Geschwindigkeiten in px/s, Gravitation in px/s², Alter/Lebensdauer in ms.
export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: number
  ageMs: number
  lifeMs: number
  gravity: number
}

/** Integriert einen Tick und entfernt abgelaufene Partikel — immutabel. */
export function updateParticles(ps: ReadonlyArray<Particle>, dtMs: number): Particle[] {
  const dt = dtMs / 1000
  const out: Particle[] = []
  for (const p of ps) {
    const ageMs = p.ageMs + dtMs
    if (ageMs >= p.lifeMs) continue
    out.push({
      ...p,
      x: p.x + p.vx * dt,
      y: p.y + p.vy * dt,
      vy: p.vy + p.gravity * dt,
      ageMs,
    })
  }
  return out
}

/** Lineares Ausblenden über die Lebensdauer, geklemmt auf [0, 1]. */
export function particleAlpha(p: Particle): number {
  return Math.max(0, 1 - p.ageMs / p.lifeMs)
}
