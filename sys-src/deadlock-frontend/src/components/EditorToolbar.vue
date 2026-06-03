<template>
  <aside class="toolbar">
    <div>
      <div class="section-label">
        // Tile Tool
      </div>
      <div class="tool-list">
        <button
          v-for="tool in TOOLBAR_TOOLS"
          :key="tool.id"
          class="tool-btn"
          :class="{ active: activeTool === tool.id }"
          :style="{ '--tool-color': tool.color }"
          @click="emit('select', tool.id)"
        >
          <div
            class="tool-swatch"
            :class="tool.id"
          />
          <span class="tool-name">{{ tool.label }}</span>
          <span class="tool-key">{{ tool.key }}</span>
        </button>
      </div>
    </div>

    <div>
      <div class="section-label">
        // Status
      </div>
      <div class="counter-grid">
        <div
          class="counter-chip"
          :class="{ 'has-start': counts.start > 0 }"
        >
          <div class="counter-num">
            {{ counts.start }}
          </div>
          <div class="counter-label">
            Start
          </div>
        </div>
        <div
          class="counter-chip"
          :class="{ 'has-goal': counts.goal > 0 }"
        >
          <div class="counter-num">
            {{ counts.goal }}
          </div>
          <div class="counter-label">
            Goal
          </div>
        </div>
        <div class="counter-chip">
          <div class="counter-num">
            {{ counts.solid }}
          </div>
          <div class="counter-label">
            Tiles
          </div>
        </div>
        <div class="counter-chip">
          <div class="counter-num">
            {{ counts.platform }}
          </div>
          <div class="counter-label">
            1-Way
          </div>
        </div>
      </div>
    </div>

    <div class="shortcuts-hint">
      <div class="shortcuts-title">
        // Shortcuts
      </div>
      <kbd>1</kbd>–<kbd>4</kbd> Tools<br>
      <kbd>0</kbd> Radierer<br>
      <kbd>Strg</kbd>+<kbd>Z</kbd> Rückgängig<br>
      <kbd>Strg</kbd>+<kbd>S</kbd> Speichern
    </div>
  </aside>
</template>

<script setup lang="ts">
import { TOOLBAR_TOOLS } from '@/game/editor/editor-toolbar';

defineProps<{
  activeTool: string;
  counts: { start: number; goal: number; solid: number; platform: number };
}>();

const emit = defineEmits<{ select: [toolId: string] }>();
</script>

<style scoped>
.toolbar {
  border-right: 1px solid rgba(240, 237, 230, 0.08);
  padding: 24px 18px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow-y: auto;
  background: var(--bg);
}

.section-label {
  font-family: 'Space Mono', monospace;
  font-size: 9px;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--fg-dim);
  margin-bottom: 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(240, 237, 230, 0.08);
}

/* — TOOL BUTTONS — */
.tool-list {
  display: flex;
  flex-direction: column;
}

.tool-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 3px solid rgba(240, 237, 230, 0.18);
  background: rgba(26, 26, 24, 0.45);
  color: var(--fg);
  font-family: 'Space Grotesk', sans-serif;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
  outline: none;
  position: relative;
  transition: border-color 0.12s, background 0.12s;
  user-select: none;
}
.tool-btn:not(:first-child) { margin-top: -3px; }
.tool-btn:hover { border-color: var(--fg); background: rgba(240, 237, 230, 0.04); }
.tool-btn.active {
  border-color: var(--tool-color);
  background: rgba(0, 0, 0, 0.4);
  box-shadow: inset 0 0 0 1px var(--tool-color);
  z-index: 2;
}
.tool-btn.active .tool-key {
  color: var(--tool-color);
  border-color: var(--tool-color);
}

/* — SWATCHES — */
.tool-swatch {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  border: 2px solid rgba(240, 237, 230, 0.2);
}
.tool-swatch.solid    { background: #1a1a18; box-shadow: inset 0 0 0 1px rgba(127, 119, 221, 0.4); }
.tool-swatch.start    { background: var(--teal); box-shadow: 0 0 8px rgba(29, 158, 117, 0.6); }
.tool-swatch.goal     { background: var(--red);  box-shadow: 0 0 8px rgba(226, 75, 74, 0.6); }
.tool-swatch.platform {
  background: #4a3b1a;
  background-image: repeating-linear-gradient(
    90deg, rgba(255, 170, 68, 0.6) 0, rgba(255, 170, 68, 0.6) 2px, transparent 2px, transparent 6px
  );
}
.tool-swatch.eraser {
  background: transparent;
  background-image: repeating-linear-gradient(
    45deg, rgba(240, 237, 230, 0.08) 0, rgba(240, 237, 230, 0.08) 2px, transparent 2px, transparent 5px
  );
  border-color: var(--fg-dim);
  position: relative;
}
.tool-swatch.eraser::after {
  content: '';
  position: absolute;
  inset: 4px;
  border: 1px dashed var(--fg-dim);
}

.tool-name { flex: 1; }
.tool-key {
  font-family: 'Space Mono', monospace;
  font-size: 9px;
  padding: 2px 6px;
  border: 1px solid var(--fg-dim);
  color: var(--fg-dim);
  letter-spacing: 0.08em;
  flex-shrink: 0;
}

/* — STATUS COUNTERS — */
.counter-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.counter-chip {
  border: 2px solid rgba(240, 237, 230, 0.15);
  padding: 8px 10px;
  font-family: 'Space Mono', monospace;
  background: rgba(0, 0, 0, 0.2);
}
.counter-num {
  font-size: 18px;
  font-weight: 700;
  color: var(--fg);
  letter-spacing: 0.05em;
  line-height: 1;
}
.counter-label {
  font-size: 8px;
  color: var(--fg-dim);
  letter-spacing: 0.18em;
  text-transform: uppercase;
  margin-top: 4px;
}
.counter-chip.has-start { border-color: var(--teal); }
.counter-chip.has-start .counter-num { color: var(--teal); }
.counter-chip.has-goal { border-color: var(--red); }
.counter-chip.has-goal .counter-num { color: var(--red); }

/* — SHORTCUTS — */
.shortcuts-hint {
  font-family: 'Space Mono', monospace;
  font-size: 9px;
  color: var(--fg-dim);
  letter-spacing: 0.1em;
  line-height: 1.8;
  padding: 10px 12px;
  border: 1px dashed rgba(240, 237, 230, 0.15);
}
.shortcuts-title {
  color: var(--fg);
  letter-spacing: 0.15em;
  margin-bottom: 6px;
}
kbd {
  font-family: 'Space Mono', monospace;
  font-size: 9px;
  padding: 1px 5px;
  background: rgba(240, 237, 230, 0.08);
  border: 1px solid rgba(240, 237, 230, 0.2);
  color: var(--fg);
  letter-spacing: 0.05em;
}
</style>
