import {
  ARROW_COUNT,
  STATIC_TRAP_COUNT,
  OBSTACLE_COUNT,
} from '../types'
import type { WeaponKind } from '../types'

export interface WeaponInventory {
  arrow: number
  trap: number
  obstacle: number
}

export interface WeaponState {
  selected: WeaponKind
  inventory: WeaponInventory
}

const HOTKEYS: Record<string, WeaponKind> = {
  '1': 'arrow',
  '2': 'trap',
  '3': 'obstacle',
}

export function createWeaponState(): WeaponState {
  return {
    selected: 'arrow',
    inventory: {
      arrow:    ARROW_COUNT,
      trap:     STATIC_TRAP_COUNT,
      obstacle: OBSTACLE_COUNT,
    },
  }
}

/**
 * Verarbeitet eine Auswahl-Eingabe: entweder Hotkey '1'/'2'/'3' oder die WeaponKind direkt
 * (UI-Klick auf einen Button). Auswahl wird abgelehnt, wenn der Vorrat der Zielwaffe leer ist
 * — sonst könnte die UI eine Waffe anzeigen, die nicht platzierbar ist.
 */
export function selectWeapon(state: WeaponState, input: string): WeaponState {
  const kind = HOTKEYS[input] ?? (isWeaponKind(input) ? input : null)
  if (kind === null) return state
  if (state.inventory[kind] <= 0) return state
  if (kind === state.selected) return state
  return { ...state, selected: kind }
}

export function consumeWeapon(state: WeaponState, kind: WeaponKind): WeaponState {
  const current = state.inventory[kind]
  if (current <= 0) return state
  return {
    ...state,
    inventory: { ...state.inventory, [kind]: current - 1 },
  }
}

export function canPlace(state: WeaponState): boolean {
  return state.inventory[state.selected] > 0
}

function isWeaponKind(s: string): s is WeaponKind {
  return s === 'arrow' || s === 'trap' || s === 'obstacle'
}
