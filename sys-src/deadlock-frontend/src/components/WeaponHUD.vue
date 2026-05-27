<template>
  <div class="weapon-hud">
    <button
      v-for="w in weapons"
      :key="w.kind"
      type="button"
      :data-weapon="w.kind"
      :class="['weapon', { active: state.selected === w.kind, empty: state.inventory[w.kind] === 0 }]"
      :title="`${w.label} (${w.hotkey})`"
      @click="$emit('select', w.kind)"
    >
      <span class="hotkey">{{ w.hotkey }}</span>
      <span class="label">{{ w.label }}</span>
      <span class="count">{{ state.inventory[w.kind] }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import type { WeaponState } from '@/game/defender/weapon-selection'
import type { WeaponKind } from '@/game/types'

defineProps<{ state: WeaponState }>()
defineEmits<{ (e: 'select', kind: WeaponKind): void }>()

const weapons: { kind: WeaponKind; label: string; hotkey: string }[] = [
  { kind: 'arrow',    label: 'Pfeil', hotkey: '1' },
  { kind: 'trap',     label: 'Falle', hotkey: '2' },
  { kind: 'obstacle', label: 'Block', hotkey: '3' },
]
</script>

<style scoped>
.weapon-hud {
  display: flex;
  gap: 8px;
  padding: 8px;
  background: rgba(26, 26, 24, 0.85);
  border-radius: 8px;
  border: 1px solid #2A2A28;
  pointer-events: auto;
}

.weapon {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 12px;
  min-width: 64px;
  background: #2A2A28;
  border: 2px solid transparent;
  border-radius: 6px;
  color: #F0EDE6;
  font-family: 'Space Mono', monospace;
  cursor: pointer;
}

.weapon:hover {
  background: #353532;
}

.weapon.active {
  border-color: #7F77DD;
  background: #353532;
}

.weapon.empty {
  opacity: 0.4;
  cursor: not-allowed;
}

.hotkey {
  font-size: 11px;
  opacity: 0.6;
}

.label {
  font-size: 13px;
  font-weight: bold;
}

.count {
  font-size: 18px;
  color: #7F77DD;
}

.weapon.empty .count {
  color: #B33333;
}
</style>
