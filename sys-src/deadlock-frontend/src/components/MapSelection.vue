<template>
  <div class="map-selection">
    <h3>Map auswählen</h3>
    <div class="map-cards">
      <div
        v-for="map in maps"
        :key="map.id"
        class="map-card"
        :class="{ selected: selected === map.id }"
        @click="selected = map.id"
      >
        <strong>{{ map.name }}</strong>
        <p>{{ map.hint }}</p>
      </div>
    </div>
    <button :disabled="!selected" @click="emit('confirm', selected!)">Match starten</button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const emit = defineEmits<{ confirm: [mapId: string] }>()

const selected = ref<string | null>(null)
const maps = [
  { id: 'cavern', name: 'Cavern', hint: 'Ausgewogen' },
  { id: 'open-sky', name: 'Open Sky', hint: 'Angreiferfreundlich' },
  { id: 'maze', name: 'Maze', hint: 'Verteidigerfreundlich' },
]
</script>
