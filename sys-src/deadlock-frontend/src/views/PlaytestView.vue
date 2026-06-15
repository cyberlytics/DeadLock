<template>
  <div class="playtest-page">
    <header class="playtest-bar">
      <div class="playtest-info">
        <span class="playtest-eyebrow">// Probelauf</span>
        <span class="playtest-name">{{ mapName }}</span>
      </div>
      <span class="playtest-hint">Bewege dich mit <kbd>A</kbd><kbd>D</kbd> / Springen <kbd>Space</kbd> · Erreiche das Ziel <span class="goal-tag">G</span></span>
      <button
        class="abort-btn"
        @click="abort"
      >
        ✕ Abbrechen
      </button>
    </header>
    <canvas
      ref="canvasRef"
      class="game-canvas"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { Application } from 'pixi.js';
import { AttackerScene } from '@/game/scenes/AttackerScene';
import { CountdownOverlay } from '@/game/ui/CountdownOverlay';
import type { TileMapData } from '@/game/types';
import { createLives } from '@/game/defender/lives';

const router = useRouter();
const canvasRef = ref<HTMLCanvasElement | null>(null);

const rawData = sessionStorage.getItem('playtest-map');
const mapData: TileMapData | null = rawData ? (JSON.parse(rawData) as TileMapData) : null;
const mapName = mapData?.name ?? 'Probelauf';

let app: Application | null = null;
let scene: AttackerScene | null = null;

onMounted(async () => {
  if (!mapData || !canvasRef.value) {
    router.push('/editor');
    return;
  }

  app = new Application();
  await app.init({ canvas: canvasRef.value, resizeTo: window, background: 0x1A1A18 });

  function startScene() {
    if (!app || !mapData) return;
    // Probelauf hat keinen Verteidiger und kein Lebenssystem — Stub mit unendlich
    // hoher Anzahl Leben, damit der Spieler nicht versehentlich verliert.
    const stubLives = createLives(Number.MAX_SAFE_INTEGER);
    scene = new AttackerScene(
      app,
      mapData,
      [],
      stubLives,
      () => ({ lives: stubLives, eliminated: false }),
      () => {
        if (!app) return;
        const overlay = new CountdownOverlay(app, 'ZIEL ERREICHT!', 2, () => {
          sessionStorage.removeItem('playtest-map');
          router.push('/editor?playtested=1');
        });
        overlay.mount();
      },
      () => {
        // Kein Verteidiger im Probelauf — onFail wird nie aufgerufen
      },
    );
    scene.mount();
  }

  startScene();
});

onUnmounted(() => {
  scene?.destroy();
  app?.destroy();
});

function abort() {
  router.push('/editor');
}
</script>

<style scoped>
.playtest-page {
  position: fixed; inset: 0;
  display: flex; flex-direction: column;
  background: #1a1a18;
}

.playtest-bar {
  position: relative; z-index: 10;
  display: flex; align-items: center; gap: 24px;
  padding: 0 24px;
  height: 52px; flex-shrink: 0;
  background: rgba(26,26,24,0.95);
  border-bottom: 2px solid var(--red);
}

.playtest-info { display: flex; align-items: baseline; gap: 12px; }
.playtest-eyebrow {
  font-family: 'Space Mono', monospace; font-size: 9px;
  letter-spacing: 0.24em; text-transform: uppercase; color: var(--red);
}
.playtest-name {
  font-family: 'Space Grotesk', sans-serif; font-size: 14px;
  font-weight: 700; letter-spacing: 0.08em; color: var(--fg);
}
.playtest-hint {
  font-family: 'Space Mono', monospace; font-size: 9px;
  letter-spacing: 0.12em; color: var(--fg-dim); flex: 1;
  text-align: center;
}
.goal-tag {
  display: inline-block; padding: 1px 5px;
  background: var(--red); color: #000;
  font-weight: 700; font-size: 9px;
}
kbd {
  font-family: 'Space Mono', monospace; font-size: 9px;
  padding: 1px 5px; background: rgba(240,237,230,0.1);
  border: 1px solid rgba(240,237,230,0.2); color: var(--fg);
}

.abort-btn {
  margin-left: auto;
  font-family: 'Space Grotesk', sans-serif; font-size: 11px;
  font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase;
  padding: 8px 18px; border: 2px solid var(--fg-dim);
  background: transparent; color: var(--fg-dim); cursor: pointer;
  transition: border-color 0.12s, color 0.12s;
}
.abort-btn:hover { border-color: var(--fg); color: var(--fg); }

.game-canvas { flex: 1; display: block; width: 100%; }
</style>
