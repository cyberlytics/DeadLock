<template>
  <RouterView />
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterView } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { soundManager } from '@/utils/sound-manager';

const auth = useAuthStore();

function onFirstInteraction() {
  soundManager.handleFirstUserInteraction();
  window.removeEventListener('pointerdown', onFirstInteraction);
  window.removeEventListener('keydown', onFirstInteraction);
}

onMounted(() => {
  auth.fetchMe();
  soundManager.preload();
  window.addEventListener('pointerdown', onFirstInteraction);
  window.addEventListener('keydown', onFirstInteraction);
});
</script>

<style>
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

:root {
  --bg:     #2C2C2A;
  --violet: #7F77DD;
  --teal:   #1D9E75;
  --red:    #E24B4A;
  --fg:     #F0EDE6;
  --fg-dim: #9B9891;
  --solid:  #1A1A18;
}

body {
  background: var(--bg);
  color: var(--fg);
  font-family: 'Space Grotesk', sans-serif;
}
</style>
