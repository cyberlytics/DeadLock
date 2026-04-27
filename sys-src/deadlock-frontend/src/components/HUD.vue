<template>
  <div class="hud">
    <span>Runde {{ round }}</span>
    <span>Phase: {{ phase === 'attacker' ? 'Angreifer' : 'Verteidiger' }}</span>
    <span>{{ score.player1 }} : {{ score.player2 }}</span>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  phase: 'attacker' | 'defender'
  round: number
  score: { player1: number; player2: number }
}>()
</script>
