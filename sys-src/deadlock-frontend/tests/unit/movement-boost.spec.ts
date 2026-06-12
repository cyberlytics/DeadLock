import { describe, it, expect } from 'vitest'
import {
  applyMovement,
  createMovementState,
  didConsumeDoubleJump,
  JUMP_VELOCITY,
  JUMP_BOOST_VELOCITY,
} from '@/game/physics/Movement'

const noSolid = () => false
const noInput = { left: false, right: false, jump: false, dash: false }
const jumpInput = { ...noInput, jump: true }

describe('Double-Jump (zweiter Tap in der Luft)', () => {
  it('erster Bodendruck löst einen normalen Sprung aus (vy = JUMP_VELOCITY)', () => {
    const grounded = { ...createMovementState(0, 0), onGround: true }
    const next = applyMovement(grounded, jumpInput, 0.016, noSolid)
    // Nach dem ersten Frame: vy ist JUMP_VELOCITY + ein Frame Gravitation.
    expect(next.vy).toBeLessThan(JUMP_VELOCITY + 50)
    expect(next.onGround).toBe(false)
  })

  it('zweiter Tap in der Luft löst Double-Jump aus (vy = JUMP_BOOST_VELOCITY)', () => {
    // Frame 1: Bodensprung
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    // Frame 2: Leertaste losgelassen, weiterhin in der Luft
    s = applyMovement(s, noInput, 0.05, noSolid)
    // Frame 3: erneut gedrückt — *in der Luft* → Double-Jump
    s = applyMovement(s, jumpInput, 0.016, noSolid)
    // vy ist auf Boost-Niveau gesnappt (plus ein Frame Gravitation)
    expect(s.vy).toBeLessThan(JUMP_BOOST_VELOCITY + 50)
  })

  it('Double-Jump kann nur einmal pro Sprung ausgeführt werden', () => {
    // Bodensprung → Air-Tap (Double-Jump verbraucht)
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    s = applyMovement(s, noInput, 0.05, noSolid)
    s = applyMovement(s, jumpInput, 0.016, noSolid)
    expect(s.vy).toBeLessThan(JUMP_BOOST_VELOCITY + 50)
    // Loslassen + erneut tappen, weiterhin in der Luft → KEIN zweiter Double-Jump
    s = applyMovement(s, noInput, 0.05, noSolid)
    const vyBefore = s.vy
    s = applyMovement(s, jumpInput, 0.016, noSolid)
    // vy folgt nur der Gravitation, kein Snap auf Boost-Geschwindigkeit
    expect(s.vy).toBeGreaterThan(vyBefore - 1)
  })

  it('Double-Jump wird erst nach Bodenkontakt wieder freigeschaltet', () => {
    // Bodensprung → Double-Jump verbraucht
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    s = applyMovement(s, noInput, 0.05, noSolid)
    s = applyMovement(s, jumpInput, 0.016, noSolid)
    // Simulieren: Spieler landet auf einer Boden-Tile
    s = applyMovement({ ...s, onGround: true, vy: 0 }, noInput, 0.05, noSolid)
    // Neuer Bodensprung
    s = applyMovement({ ...s, onGround: true, vy: 0 }, jumpInput, 0.016, noSolid)
    expect(s.vy).toBeLessThan(JUMP_VELOCITY + 50)
    // Air-Tap → Double-Jump ist wieder verfügbar
    s = applyMovement(s, noInput, 0.05, noSolid)
    s = applyMovement(s, jumpInput, 0.016, noSolid)
    expect(s.vy).toBeLessThan(JUMP_BOOST_VELOCITY + 50)
  })

  it('erster Druck in der Luft (ohne vorherigen Bodensprung) löst keinen Double-Jump aus', () => {
    // Spieler fällt von einer Plattform: in der Luft, hatte noch nie Boden-Sprung
    const fallen = {
      ...createMovementState(0, 0),
      onGround: false,
      vy: 50,
    }
    const next = applyMovement(fallen, jumpInput, 0.016, noSolid)
    // vy folgt nur der Gravitation (50 + g*dt), kein Snap auf Boost-Geschwindigkeit
    expect(next.vy).toBeGreaterThan(JUMP_BOOST_VELOCITY + 100)
  })

  it('1.5x Höhe: |JUMP_BOOST_VELOCITY| = sqrt(1.5) * |JUMP_VELOCITY|', () => {
    // Aus h = v²/(2g) folgt: für 1.5x Höhe braucht es sqrt(1.5)-fache Geschwindigkeit.
    const ratio = Math.abs(JUMP_BOOST_VELOCITY) / Math.abs(JUMP_VELOCITY)
    expect(ratio).toBeCloseTo(Math.sqrt(1.5), 3)
  })
})

describe('didConsumeDoubleJump', () => {
  it('erkennt den Frame-Übergang, in dem der Double-Jump verbraucht wird', () => {
    // Bodensprung (armiert) → Taste los → Air-Tap (verbraucht)
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    s = applyMovement(s, noInput, 0.05, noSolid)
    const prev = s
    const next = applyMovement(prev, jumpInput, 0.016, noSolid)
    expect(didConsumeDoubleJump(prev, next)).toBe(true)
  })

  it('feuert nicht beim Bodensprung (Boost wird armiert, nicht verbraucht)', () => {
    const grounded = { ...createMovementState(0, 0), onGround: true }
    const next = applyMovement(grounded, jumpInput, 0.016, noSolid)
    expect(didConsumeDoubleJump(grounded, next)).toBe(false)
  })

  it('feuert nicht ohne Zustandswechsel (Flug ohne Tap)', () => {
    const prev = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    const next = applyMovement(prev, noInput, 0.05, noSolid)
    expect(didConsumeDoubleJump(prev, next)).toBe(false)
  })
})
