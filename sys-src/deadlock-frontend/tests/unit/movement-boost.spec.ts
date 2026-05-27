import { describe, it, expect } from 'vitest'
import {
  applyMovement,
  createMovementState,
  JUMP_VELOCITY,
  JUMP_BOOST_VELOCITY,
} from '@/game/physics/Movement'

const noSolid = () => false
const noInput = { left: false, right: false, jump: false, dash: false }
const jumpInput = { ...noInput, jump: true }

describe('Boost-Sprung (Doppel-Tap Leertaste)', () => {
  it('erster Bodendruck löst einen normalen Sprung aus (vy = JUMP_VELOCITY)', () => {
    const grounded = { ...createMovementState(0, 0), onGround: true }
    const next = applyMovement(grounded, jumpInput, 0.016, noSolid)
    // Nach dem ersten Frame: vy ist JUMP_VELOCITY + ein Frame Gravitation.
    // Vor dem Gravity-Update lag vy exakt bei JUMP_VELOCITY — testen lässt sich das
    // gut über die obere Schranke: vy ist nahe an JUMP_VELOCITY (sehr negativ).
    expect(next.vy).toBeLessThan(JUMP_VELOCITY + 50)
    expect(next.onGround).toBe(false)
  })

  it('zweiter Tap binnen Fenster setzt vy auf Boost-Geschwindigkeit', () => {
    // Frame 1: am Boden, Leertaste gedrückt → normaler Sprung, jumpHeld wird true
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    // Frame 2: Leertaste losgelassen (in der Luft)
    s = applyMovement(s, noInput, 0.05, noSolid)
    // Frame 3: erneut gedrückt → Edge in der Luft, innerhalb des Fensters → Boost
    s = applyMovement(s, jumpInput, 0.016, noSolid)
    expect(s.vy).toBeLessThan(JUMP_BOOST_VELOCITY + 50)
  })

  it('zweiter Tap außerhalb des Fensters löst keinen Boost aus', () => {
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    // 0.5 s ohne Leertaste — länger als das Boost-Fenster (0.3 s)
    s = applyMovement(s, noInput, 0.5, noSolid)
    const vyBefore = s.vy
    s = applyMovement(s, jumpInput, 0.016, noSolid)
    // vy darf NICHT auf Boost-Niveau gesnappt sein — Bewegung folgt nur der Gravitation.
    expect(s.vy).toBeGreaterThan(JUMP_BOOST_VELOCITY + 100)
    expect(s.vy).toBeGreaterThan(vyBefore) // Gravity hat addiert
  })

  it('Boost ist nur einmal pro Sprung möglich', () => {
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    s = applyMovement(s, noInput, 0.05, noSolid)
    s = applyMovement(s, jumpInput, 0.016, noSolid)
    // Boost wurde aktiviert; jetzt nochmal loslassen + drücken
    s = applyMovement(s, noInput, 0.05, noSolid)
    const vyBefore = s.vy
    s = applyMovement(s, jumpInput, 0.016, noSolid)
    // Dritter Druck darf vy NICHT erneut auf Boost-Niveau setzen
    expect(s.vy).toBeGreaterThan(vyBefore - 10) // im Wesentlichen nur Gravitation
  })

  it('erster Druck in der Luft (ohne vorherigen Sprung) löst keinen Boost aus', () => {
    // Spieler fällt von einer Plattform: in der Luft, hatte noch nie Boden-Sprung
    const fallen = {
      ...createMovementState(0, 0),
      onGround: false,
      vy: 50,
    }
    const next = applyMovement(fallen, jumpInput, 0.016, noSolid)
    expect(next.vy).toBeGreaterThan(JUMP_BOOST_VELOCITY + 100)
  })

  it('1.5x Höhe: |JUMP_BOOST_VELOCITY| = sqrt(1.5) * |JUMP_VELOCITY|', () => {
    // Aus h = v²/(2g) folgt: für 1.5x Höhe braucht es sqrt(1.5)-fache Geschwindigkeit.
    const ratio = Math.abs(JUMP_BOOST_VELOCITY) / Math.abs(JUMP_VELOCITY)
    expect(ratio).toBeCloseTo(Math.sqrt(1.5), 3)
  })
})
