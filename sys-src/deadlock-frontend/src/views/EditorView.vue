<template>
  <div class="page">
    <div class="bg-grid"></div>

    <header class="topbar">
      <div class="topbar-left">
        <div class="brand-block">
          <span class="brand-eyebrow">WAE · Map Editor</span>
          <div class="brand-wordmark">
            <span class="dead">DEAD</span><span class="lock">LOCK</span>
          </div>
        </div>
        <nav class="breadcrumb">
          <RouterLink to="/" class="crumb">Hauptmenü</RouterLink>
          <span class="sep">/</span>
          <span class="crumb-active">Editor</span>
        </nav>
      </div>
      <div class="topbar-right">
        <RouterLink to="/" class="back-link">← Zurück</RouterLink>
      </div>
    </header>

    <main class="workspace">
      <EditorToolbar
        :active-tool="activeTool"
        :counts="counts"
        @select="activeTool = $event"
      />

      <section class="canvas-area">
        <div class="canvas-header">
          <input v-model="mapTitle" class="canvas-title-input" />
          <div class="canvas-meta">
            <span>Grid · <span class="dim-val">30 × 20</span></span>
            <span>Tile · <span class="dim-val">28 px</span></span>
          </div>
        </div>
        <div class="editor-card">
          <div class="canvas-placeholder">
            <span class="placeholder-label">// Canvas — MAP-2 PixiJS Renderer</span>
          </div>
        </div>
      </section>

      <aside class="properties">
        <div class="prop-group">
          <div class="prop-group-label"><span class="accent">//</span> Map Properties</div>
          <div class="prop-row">
            <span class="prop-key">Erstellt</span>
            <span class="prop-val">{{ today }}</span>
          </div>
          <div class="prop-row">
            <span class="prop-key">Sichtbarkeit</span>
            <span class="prop-val" style="color: var(--violet)">Privat</span>
          </div>
        </div>
        <div class="prop-group">
          <div class="prop-group-label"><span class="accent">//</span> Validierung</div>
          <div class="validation-list">
            <div class="validation-item" :class="counts.start > 0 ? 'ok' : 'fail'">
              <span class="val-icon">{{ counts.start > 0 ? '✓' : '✕' }}</span>
              <span>{{ counts.start > 0 ? 'Start platziert' : 'Start fehlt' }}</span>
            </div>
            <div class="validation-item" :class="counts.goal > 0 ? 'ok' : 'fail'">
              <span class="val-icon">{{ counts.goal > 0 ? '✓' : '✕' }}</span>
              <span>{{ counts.goal > 0 ? 'Ziel platziert' : 'Ziel fehlt' }}</span>
            </div>
          </div>
        </div>
      </aside>
    </main>

    <footer class="action-bar">
      <div class="action-status" :class="canSave ? 'ready' : 'draft'">
        <div class="dot"></div>
        <span>{{ canSave ? 'Bereit · Speichern zum Testen' : 'Entwurf · Fehlende Pflicht-Tiles' }}</span>
      </div>
      <div class="action-buttons">
        <RouterLink to="/" class="btn btn-ghost">Zurück</RouterLink>
        <button class="btn btn-save" :disabled="!canSave">Speichern →</button>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { RouterLink } from 'vue-router'
import EditorToolbar from '@/components/EditorToolbar.vue'

const mapTitle = ref('UNTITLED MAP')
const activeTool = ref('solid')

const counts = ref({ start: 0, goal: 0, solid: 0, platform: 0 })

const canSave = computed(() => counts.value.start > 0 && counts.value.goal > 0)

const today = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: 'short', year: 'numeric' })
</script>

<style scoped>
.page {
  position: fixed;
  inset: 0;
  background: var(--bg);
  color: var(--fg);
  font-family: 'Space Grotesk', sans-serif;
  display: flex;
  flex-direction: column;
}

.bg-grid {
  position: fixed; inset: 0; pointer-events: none; z-index: 0;
  background-image:
    linear-gradient(rgba(240,237,230,0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240,237,230,0.035) 1px, transparent 1px);
  background-size: 60px 60px;
}

/* — TOPBAR — */
.topbar {
  position: relative; z-index: 10;
  display: flex; justify-content: space-between; align-items: center;
  padding: 16px 32px;
  border-bottom: 1px solid rgba(240,237,230,0.08);
  height: 68px;
  flex-shrink: 0;
}
.topbar-left { display: flex; align-items: center; gap: 28px; }
.brand-block { display: flex; flex-direction: column; gap: 2px; }
.brand-eyebrow {
  font-family: 'Space Mono', monospace; font-size: 9px;
  letter-spacing: 0.28em; text-transform: uppercase; color: var(--fg-dim);
}
.brand-wordmark { font-size: 20px; font-weight: 700; letter-spacing: 0.06em; line-height: 1; }
.dead { color: var(--fg); }
.lock { color: var(--teal); }
.breadcrumb {
  display: flex; align-items: center; gap: 10px;
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.18em; text-transform: uppercase; color: var(--fg-dim);
}
.sep { opacity: 0.4; }
.crumb { color: var(--fg-dim); text-decoration: none; transition: color 0.15s; }
.crumb:hover { color: var(--fg); }
.crumb-active { color: var(--violet); }
.back-link {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.2em; text-transform: uppercase; color: var(--fg-dim);
  text-decoration: none; transition: color 0.15s;
}
.back-link:hover { color: var(--fg); }

/* — WORKSPACE — */
.workspace {
  position: relative; z-index: 5;
  display: grid;
  grid-template-columns: 200px 1fr 260px;
  flex: 1;
  overflow: hidden;
}

/* — CANVAS — */
.canvas-area {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  padding: 24px 20px; overflow: hidden;
}
.canvas-header {
  display: flex; align-items: center; justify-content: space-between;
  width: 100%; max-width: 860px; margin-bottom: 12px; gap: 16px;
}
.canvas-title-input {
  background: transparent; border: none;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 20px; font-weight: 700; letter-spacing: 0.06em;
  color: var(--fg); padding: 4px 8px;
  border-bottom: 2px dashed transparent; outline: none; width: 240px;
  transition: border-color 0.15s;
}
.canvas-title-input:hover, .canvas-title-input:focus { border-bottom-color: var(--violet); }
.canvas-meta {
  font-family: 'Space Mono', monospace; font-size: 10px;
  color: var(--fg-dim); letter-spacing: 0.18em; text-transform: uppercase;
  display: flex; gap: 16px; align-items: center;
}
.dim-val { color: var(--fg); }
.editor-card {
  border: 3px solid var(--fg);
  box-shadow: 6px 6px 0 var(--violet);
  background: var(--bg);
  width: 840px; height: 560px;
  display: flex; align-items: center; justify-content: center;
}
.canvas-placeholder {
  text-align: center;
}
.placeholder-label {
  font-family: 'Space Mono', monospace; font-size: 13px;
  color: var(--fg-dim); letter-spacing: 0.15em; text-transform: uppercase;
}

/* — PROPERTIES — */
.properties {
  border-left: 1px solid rgba(240,237,230,0.08);
  padding: 24px 18px; display: flex; flex-direction: column;
  gap: 18px; overflow-y: auto;
}
.prop-group {
  border: 2px solid rgba(240,237,230,0.15);
  padding: 14px; background: rgba(26,26,24,0.4);
}
.prop-group-label {
  font-family: 'Space Mono', monospace; font-size: 9px;
  letter-spacing: 0.22em; text-transform: uppercase;
  color: var(--fg-dim); margin-bottom: 12px;
}
.accent { color: var(--violet); }
.prop-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 6px 0; font-family: 'Space Mono', monospace; font-size: 10px;
}
.prop-key { color: var(--fg-dim); letter-spacing: 0.14em; text-transform: uppercase; }
.prop-val { color: var(--fg); font-weight: 700; letter-spacing: 0.06em; }
.validation-list { display: flex; flex-direction: column; gap: 8px; }
.validation-item {
  display: flex; align-items: center; gap: 10px;
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.1em; text-transform: uppercase;
  padding: 8px 10px; border: 2px solid rgba(240,237,230,0.12);
  background: rgba(0,0,0,0.15);
}
.validation-item.ok   { border-color: var(--teal); color: var(--teal); }
.validation-item.fail { border-color: var(--red);  color: var(--red); }
.val-icon { font-family: 'Space Mono', monospace; font-size: 12px; }

/* — ACTION BAR — */
.action-bar {
  position: relative; z-index: 10;
  height: 76px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 32px; border-top: 1px solid rgba(240,237,230,0.08); gap: 16px;
}
.action-status {
  font-family: 'Space Mono', monospace; font-size: 10px;
  letter-spacing: 0.18em; text-transform: uppercase; color: var(--fg-dim);
  display: flex; align-items: center; gap: 12px;
}
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--fg-dim); }
.action-status.draft .dot { background: var(--violet); box-shadow: 0 0 8px var(--violet); animation: pulse 1.8s ease-in-out infinite; }
.action-status.ready .dot { background: var(--teal); box-shadow: 0 0 8px var(--teal); }
@keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }
.action-buttons { display: flex; gap: 16px; align-items: center; }
.btn {
  font-family: 'Space Grotesk', sans-serif; font-size: 13px; font-weight: 700;
  letter-spacing: 0.16em; text-transform: uppercase;
  padding: 14px 28px; border: 3px solid; background: transparent;
  cursor: pointer; position: relative; outline: none; text-decoration: none;
  display: inline-block;
  transition: transform 0.12s, background 0.12s, color 0.12s;
}
.btn::after {
  content: ''; position: absolute; bottom: -5px; right: -5px;
  width: 100%; height: 100%; border: 3px solid; z-index: -1;
  transition: bottom 0.12s, right 0.12s;
}
.btn:hover { transform: translate(-2px,-2px); }
.btn:hover::after { bottom: -7px; right: -7px; }
.btn-ghost { border-color: var(--fg-dim); color: var(--fg-dim); }
.btn-ghost::after { border-color: var(--fg-dim); }
.btn-ghost:hover { border-color: var(--fg); color: var(--fg); }
.btn-save { border-color: var(--teal); background: var(--teal); color: var(--bg); }
.btn-save::after { border-color: var(--teal); }
.btn-save:hover:not(:disabled) { background: transparent; color: var(--teal); }
.btn-save:disabled { border-color: var(--fg-dim); background: transparent; color: var(--fg-dim); cursor: not-allowed; transform: none; }
.btn-save:disabled::after { border-color: var(--fg-dim); }
</style>
