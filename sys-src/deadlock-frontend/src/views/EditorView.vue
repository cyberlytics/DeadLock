<template>
  <div class="page">
    <div class="bg-grid"></div>
    <div class="topbar">
      <RouterLink to="/" class="back-link">← Hauptmenü</RouterLink>
      <span class="topbar-tag">Map Editor</span>
    </div>
    <div class="placeholder">
      <div class="placeholder-label">// Map Editor</div>
      <div class="placeholder-sub">MAP-1 bis MAP-10 · In Entwicklung</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<style scoped>
.page {
  position: fixed;
  inset: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: 'Space Grotesk', sans-serif;
}
.bg-grid {
  position: fixed; inset: 0; pointer-events: none; z-index: 0;
  background-image:
    linear-gradient(rgba(240,237,230,0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240,237,230,0.035) 1px, transparent 1px);
  background-size: 60px 60px;
}
.topbar {
  position: fixed; top: 0; left: 0; right: 0; z-index: 20;
  display: flex; justify-content: space-between; align-items: center;
  padding: 18px 32px;
}
.back-link {
  font-family: 'Space Mono', monospace;
  font-size: 11px; color: var(--fg-dim);
  letter-spacing: 0.18em; text-transform: uppercase;
  text-decoration: none; transition: color 0.15s;
}
.back-link:hover { color: var(--fg); }
.topbar-tag {
  font-family: 'Space Mono', monospace;
  font-size: 11px; color: var(--red);
  letter-spacing: 0.18em; text-transform: uppercase;
}
.placeholder {
  position: fixed; inset: 0; z-index: 10;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 12px;
}
.placeholder-label {
  font-family: 'Space Mono', monospace;
  font-size: 28px; font-weight: 700;
  letter-spacing: 0.1em; color: var(--red);
}
.placeholder-sub {
  font-family: 'Space Mono', monospace;
  font-size: 11px; color: var(--fg-dim);
  letter-spacing: 0.15em; text-transform: uppercase;
}
</style>
