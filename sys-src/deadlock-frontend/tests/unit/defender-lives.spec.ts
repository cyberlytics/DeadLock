import { describe, it, expect } from 'vitest'
import { createLives, takeHit, isEliminated } from '@/game/defender/lives'
import { DEFAULT_GHOST_LIVES } from '@/game/types'

describe('createLives', () => {
  it('starts at the configured default (US2: 3)', () => {
    const lives = createLives()
    expect(lives.remaining).toBe(DEFAULT_GHOST_LIVES)
    expect(lives.total).toBe(DEFAULT_GHOST_LIVES)
  })

  it('can be initialised with a custom count (US6 future config)', () => {
    const lives = createLives(5)
    expect(lives.remaining).toBe(5)
    expect(lives.total).toBe(5)
  })
})

describe('takeHit', () => {
  it('decrements remaining by one', () => {
    const lives = takeHit(createLives())
    expect(lives.remaining).toBe(DEFAULT_GHOST_LIVES - 1)
  })

  it('does not go below zero on repeated hits', () => {
    let lives = createLives(2)
    lives = takeHit(lives)
    lives = takeHit(lives)
    lives = takeHit(lives)
    expect(lives.remaining).toBe(0)
  })

  it('leaves total unchanged for the UI', () => {
    const lives = takeHit(createLives())
    expect(lives.total).toBe(DEFAULT_GHOST_LIVES)
  })
})

describe('isEliminated', () => {
  it('is false while lives remain', () => {
    expect(isEliminated(createLives())).toBe(false)
  })

  it('is true exactly when remaining reaches zero', () => {
    let lives = createLives(1)
    expect(isEliminated(lives)).toBe(false)
    lives = takeHit(lives)
    expect(isEliminated(lives)).toBe(true)
  })
})
