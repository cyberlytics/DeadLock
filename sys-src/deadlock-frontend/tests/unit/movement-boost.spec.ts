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
    expect(next.vy).toBeLessThan(JUMP_VELOCITY + 50)
    expect(next.onGround).toBe(false)
  })

  it('zweiter Tap am BODEN binnen Fenster setzt vy auf Boost-Geschwindigkeit', () => {
    // Frame 1: am Boden, Leertaste gedrückt → normaler Sprung
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    // Frame 2: Leertaste losgelassen; Spieler landet wieder (Simulation: onGround=true)
    s = applyMovement({ ...s, onGround: true, vy: 0 }, noInput, 0.05, noSolid)
    // Frame 3: erneut gedrückt — *am Boden*, innerhalb Fenster → Boost
    s = applyMovement({ ...s, onGround: true, vy: 0 }, jumpInput, 0.016, noSolid)
    expect(s.vy).toBeLessThan(JUMP_BOOST_VELOCITY + 50)
  })

  it('zweiter Tap am Boden außerhalb des Fensters löst keinen Boost aus', () => {
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    // 0.5 s ohne Leertaste — länger als das Boost-Fenster (0.3 s); auf Boden
    s = applyMovement({ ...s, onGround: true, vy: 0 }, noInput, 0.5, noSolid)
    // Erneuter Druck am Boden außerhalb des Fensters → nur normaler Sprung
    s = applyMovement({ ...s, onGround: true, vy: 0 }, jumpInput, 0.016, noSolid)
    expect(s.vy).toBeGreaterThan(JUMP_BOOST_VELOCITY + 100)
    expect(s.vy).toBeLessThan(JUMP_VELOCITY + 50)
  })

  it('zweiter Tap IN DER LUFT löst keinen Boost aus (auch im Boost-Fenster)', () => {
    // Frame 1: Sprung vom Boden
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    // Frame 2: Leertaste losgelassen, weiterhin in der Luft
    s = applyMovement(s, noInput, 0.05, noSolid)
    const vyBefore = s.vy
    // Frame 3: Druck in der Luft (innerhalb des Fensters) — darf KEINEN Boost auslösen
    s = applyMovement(s, jumpInput, 0.016, noSolid)
    // vy bleibt im Bereich der natürlichen Gravitation; KEIN Snap auf Boost-Niveau
    expect(s.vy).toBeGreaterThan(JUMP_BOOST_VELOCITY + 100)
    // Schwerkraft wirkt weiter, also vy hat sich nur leicht erhöht
    expect(s.vy).toBeGreaterThan(vyBefore - 1)
  })

  it('Boost wird beim Boden-Boost-Sprung verbraucht (nicht ein zweites Mal)', () => {
    // Tap 1 am Boden
    let s = applyMovement(
      { ...createMovementState(0, 0), onGround: true },
      jumpInput, 0.016, noSolid,
    )
    // Landen + Loslassen
    s = applyMovement({ ...s, onGround: true, vy: 0 }, noInput, 0.05, noSolid)
    // Tap 2 am Boden im Fenster → Boost
    s = applyMovement({ ...s, onGround: true, vy: 0 }, jumpInput, 0.016, noSolid)
    expect(s.vy).toBeLessThan(JUMP_BOOST_VELOCITY + 50)
    // Landen + Loslassen + erneut tappen — Boost ist verbraucht
    s = applyMovement({ ...s, onGround: true, vy: 0 }, noInput, 0.05, noSolid)
    s = applyMovement({ ...s, onGround: true, vy: 0 }, jumpInput, 0.016, noSolid)
    // Dritter Bodentap setzt zwar wieder einen normalen Sprung, aber kein weiteres
    // Boost (Boost wurde im vorigen Tap verbraucht; jumpEdgeAge wurde gerade reset)
    expect(s.vy).toBeGreaterThan(JUMP_BOOST_VELOCITY + 100)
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
