import { describe, it, expect } from '@jest/globals'
import { generateLobbyCode } from '../../src/utils/lobby-code'

const CODE_RE = /^[A-Z0-9]{6}$/

describe('generateLobbyCode', () => {
  it('returns a string of exactly 6 characters', () => {
    const code = generateLobbyCode(new Set())
    expect(code).toHaveLength(6)
  })

  it('returns only uppercase letters and digits', () => {
    const code = generateLobbyCode(new Set())
    expect(code).toMatch(CODE_RE)
  })

  it('generates different codes across multiple calls (probabilistic)', () => {
    const codes = new Set(Array.from({ length: 20 }, () => generateLobbyCode(new Set())))
    expect(codes.size).toBeGreaterThan(1)
  })

  it('avoids codes already in the active set', () => {
    // Force a specific sequence via injected random
    const seq = [0, 0, 0, 0, 0, 0,   // first attempt → 'AAAAAA' (collides)
                 0, 0, 0, 0, 0, 1]   // second attempt → 'AAAAB'... first different char
    let idx = 0
    const deterministicRandom = () => seq[idx++]! / 36

    const active = new Set(['AAAAAA'])
    const code = generateLobbyCode(active, deterministicRandom)
    expect(active.has('AAAAAA')).toBe(true)
    expect(code).not.toBe('AAAAAA')
    expect(code).toMatch(CODE_RE)
  })

  it('does not return a code that is in the active set', () => {
    // Deterministic: always produces 'AAAAAA' first, then something else
    let call = 0
    const deterministicRandom = () => {
      // calls 0–5: all 0 → 'AAAAAA'; calls 6–11: index 1 on last char → 'AAAAAB'
      if (call < 6) { call++; return 0 }
      call++
      return call % 12 === 0 ? 1 / 36 : 0
    }
    const active = new Set(['AAAAAA'])
    const code = generateLobbyCode(active, deterministicRandom)
    expect(active.has(code)).toBe(false)
  })

  it('throws when code space is exhausted (max retries exceeded)', () => {
    // Always returns the same code → will always collide
    const alwaysSame = () => 0
    const active = new Set(['AAAAAA'])
    expect(() => generateLobbyCode(active, alwaysSame)).toThrow()
  })

  it('is deterministic with injected random function', () => {
    const fixed = () => 0.5
    const code1 = generateLobbyCode(new Set(), fixed)
    const code2 = generateLobbyCode(new Set(), fixed)
    expect(code1).toBe(code2)
  })
})
