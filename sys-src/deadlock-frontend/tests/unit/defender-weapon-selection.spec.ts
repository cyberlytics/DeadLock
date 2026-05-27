import { describe, it, expect } from 'vitest'
import {
  createWeaponState,
  selectWeapon,
  consumeWeapon,
  canPlace,
} from '@/game/defender/weapon-selection'
import {
  ARROW_COUNT,
  STATIC_TRAP_COUNT,
  OBSTACLE_COUNT,
} from '@/game/types'

describe('createWeaponState', () => {
  it('starts with arrow selected and full inventory per US2 defaults', () => {
    const s = createWeaponState()
    expect(s.selected).toBe('arrow')
    expect(s.inventory.arrow).toBe(ARROW_COUNT)
    expect(s.inventory.trap).toBe(STATIC_TRAP_COUNT)
    expect(s.inventory.obstacle).toBe(OBSTACLE_COUNT)
  })
})

describe('selectWeapon', () => {
  it('maps hotkey "1" to arrow, "2" to trap, "3" to obstacle', () => {
    const s = createWeaponState()
    expect(selectWeapon(s, '1').selected).toBe('arrow')
    expect(selectWeapon(s, '2').selected).toBe('trap')
    expect(selectWeapon(s, '3').selected).toBe('obstacle')
  })

  it('also accepts the weapon kind directly (UI button click)', () => {
    const s = createWeaponState()
    expect(selectWeapon(s, 'trap').selected).toBe('trap')
  })

  it('refuses to select a weapon whose inventory is empty', () => {
    let s = createWeaponState()
    s = { ...s, inventory: { ...s.inventory, trap: 0 } }
    const next = selectWeapon(s, '2')
    expect(next.selected).toBe(s.selected) // unverändert
  })

  it('returns the same state for unknown keys (defensive)', () => {
    const s = createWeaponState()
    expect(selectWeapon(s, '9')).toBe(s)
  })
})

describe('consumeWeapon', () => {
  it('decrements the inventory of the consumed kind', () => {
    const s = createWeaponState()
    const next = consumeWeapon(s, 'arrow')
    expect(next.inventory.arrow).toBe(ARROW_COUNT - 1)
    expect(next.inventory.trap).toBe(STATIC_TRAP_COUNT)
    expect(next.inventory.obstacle).toBe(OBSTACLE_COUNT)
  })

  it('does not decrement below zero', () => {
    let s = createWeaponState()
    s = { ...s, inventory: { ...s.inventory, obstacle: 0 } }
    const next = consumeWeapon(s, 'obstacle')
    expect(next.inventory.obstacle).toBe(0)
  })

  it('does not change the selection on its own', () => {
    let s = createWeaponState()
    s = selectWeapon(s, 'trap')
    const next = consumeWeapon(s, 'trap')
    expect(next.selected).toBe('trap')
  })
})

describe('canPlace', () => {
  it('is true when the currently selected weapon has stock', () => {
    const s = createWeaponState()
    expect(canPlace(s)).toBe(true)
  })

  it('is false when the currently selected weapon is exhausted', () => {
    let s = createWeaponState()
    s = { ...s, inventory: { ...s.inventory, arrow: 0 } }
    expect(canPlace(s)).toBe(false)
  })
})
