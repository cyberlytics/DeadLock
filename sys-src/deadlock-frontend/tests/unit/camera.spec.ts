import { describe, it, expect } from 'vitest'
import { computeCameraPosition } from '@/game/scenes/camera'

describe('computeCameraPosition', () => {
  it('centres the world horizontally when it fits on screen', () => {
    const { x } = computeCameraPosition(400, 800, 800, 600, 200, 400)
    expect(x).toBe(200) // (800 - 400) / 2
  })

  it('centres the world vertically when it fits on screen', () => {
    const { y } = computeCameraPosition(800, 400, 800, 600, 400, 200)
    expect(y).toBe(100) // (600 - 400) / 2
  })

  it('clamps camera so the left edge does not go past 0 (target near start)', () => {
    // worldW=2000 screenW=800 target at x=100 → ideal would be 800/2-100=300, clamped to 0
    const { x } = computeCameraPosition(2000, 2000, 800, 600, 100, 300)
    expect(x).toBe(0)
  })

  it('clamps camera so the right edge does not go past worldW - screenW (target near end)', () => {
    // worldW=2000 screenW=800 target at x=1950 → ideal is 400-1950=-1550, clamped to 800-2000=-1200
    const { x } = computeCameraPosition(2000, 2000, 800, 600, 1950, 300)
    expect(x).toBe(-1200) // screenW - worldW
  })

  it('follows the target in the middle of a large world', () => {
    // worldW=2000 screenW=800 target at x=1000 → 400-1000=-600
    const { x } = computeCameraPosition(2000, 2000, 800, 600, 1000, 300)
    expect(x).toBe(-600)
  })
})
