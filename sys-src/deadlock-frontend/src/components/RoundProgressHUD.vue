<template>
  <svg
    :width="svgW"
    :height="H"
    :viewBox="`0 0 ${svgW} ${H}`"
    xmlns="http://www.w3.org/2000/svg"
    class="round-hud"
  >
    <defs>
      <!-- Glow-Filter für abgeschlossene Kreise -->
      <filter
        id="glow"
        x="-50%"
        y="-50%"
        width="200%"
        height="200%"
      >
        <feGaussianBlur
          in="SourceGraphic"
          stdDeviation="3"
          result="blur"
        />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <!-- Drop-Shadow für alle Elemente -->
      <filter
        id="shadow"
        x="-30%"
        y="-30%"
        width="160%"
        height="160%"
      >
        <feDropShadow
          dx="0"
          dy="1"
          stdDeviation="2"
          flood-color="#000"
          flood-opacity="0.6"
        />
      </filter>
    </defs>

    <!-- Verbindungslinien -->
    <line
      v-for="c in connectors"
      :key="`line-${c.index}`"
      :x1="c.x1"
      :y1="CY"
      :x2="c.x2"
      :y2="CY"
      :stroke="c.isCompleted ? '#7F77DD' : '#777777'"
      stroke-width="3"
      :stroke-opacity="c.isCompleted ? 1 : 0.45"
      stroke-linecap="round"
      filter="url(#shadow)"
    />

    <!-- Kreise -->
    <g
      v-for="c in circles"
      :key="`circle-${c.index}`"
    >
      <!-- Kreis-Fläche -->
      <circle
        :cx="c.cx"
        :cy="CY"
        :r="R"
        :fill="c.isCompleted ? '#7F77DD' : 'transparent'"
        :fill-opacity="c.isCurrent ? 0.18 : 1"
        :stroke="c.isCompleted ? '#B0A8EE' : c.isCurrent ? '#9088CC' : '#777777'"
        :stroke-width="c.isCurrent ? 2.5 : 2"
        :stroke-opacity="c.isCompleted || c.isCurrent ? 1 : 0.5"
        :filter="c.isCompleted ? 'url(#glow)' : 'url(#shadow)'"
        class="circle-shape"
      />

      <!-- Zahl (alle außer letztem) -->
      <text
        v-if="!c.isLast"
        :x="c.cx"
        :y="CY + 5"
        text-anchor="middle"
        font-family="'Space Mono', monospace"
        font-size="14"
        font-weight="bold"
        :fill="c.isCompleted ? '#FFFFFF' : c.isCurrent ? '#9088CC' : '#999999'"
        :fill-opacity="c.isCompleted || c.isCurrent ? 1 : 0.6"
        filter="url(#shadow)"
      >{{ c.index + 1 }}</text>

      <!-- Ziel-Fahne (letzter Kreis) -->
      <g
        v-else
        :fill="c.isCompleted ? '#FFFFFF' : c.isCurrent ? '#9088CC' : '#999999'"
        :opacity="c.isCompleted || c.isCurrent ? 1 : 0.55"
        filter="url(#shadow)"
      >
        <!-- Fahnenmast -->
        <line
          :x1="c.cx - 5"
          :y1="CY - 12"
          :x2="c.cx - 5"
          :y2="CY + 11"
          :stroke="c.isCompleted ? '#FFFFFF' : c.isCurrent ? '#9088CC' : '#999999'"
          stroke-width="2.5"
          stroke-linecap="round"
        />
        <!-- Wimpel -->
        <polygon
          :points="`${c.cx - 5},${CY - 12} ${c.cx + 11},${CY - 4} ${c.cx - 5},${CY + 4}`"
        />
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  roundsCompleted: number
  totalRounds: number
}>()

const R    = 20
const GAP  = 32
const STEP = R * 2 + GAP
const PAD  = 24
const CY   = 32
const H    = 64

const svgW = computed(() => R * 2 + (props.totalRounds - 1) * STEP + PAD * 2)

const circles = computed(() =>
  Array.from({ length: props.totalRounds }, (_, i) => ({
    cx: PAD + R + i * STEP,
    isCompleted: i < props.roundsCompleted,
    isCurrent: i === props.roundsCompleted && props.roundsCompleted < props.totalRounds,
    isLast: i === props.totalRounds - 1,
    index: i,
  }))
)

const connectors = computed(() =>
  Array.from({ length: props.totalRounds - 1 }, (_, i) => ({
    x1: PAD + R + i * STEP + R,
    x2: PAD + R + (i + 1) * STEP - R,
    isCompleted: i < props.roundsCompleted,
    index: i,
  }))
)
</script>

<style scoped>
.round-hud {
  overflow: visible;
}

.circle-shape {
  transition: fill 0.3s ease, stroke 0.3s ease;
}
</style>
