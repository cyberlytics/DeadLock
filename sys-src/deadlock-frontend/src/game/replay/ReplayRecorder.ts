import type { CharacterAction, ReplayData, ReplayFrame } from '../types'

/**
 * Zeichnet die Bewegung des Angreifers als Keyframe-Sequenz auf.
 * Wird einmal pro Ticker-Update mit der aktuellen Position aufgerufen.
 * Die aufgezeichneten Frames werden später von ReplayPlayer abgespielt.
 *
 * Wichtig: record() speichert absolute Timestamps (ms seit start()),
 * keine Frame-Deltas — dadurch ist die Wiedergabe framerate-unabhängig.
 */
export class ReplayRecorder {
  private frames: ReplayFrame[] = []
  private startTime = 0
  private recording = false

  start() {
    this.frames = []
    this.startTime = performance.now()
    this.recording = true
  }

  // Wird jeden Frame in AttackerScene aufgerufen — außerhalb einer Aufnahme ein No-Op
  record(x: number, y: number, action: CharacterAction) {
    if (!this.recording) return
    this.frames.push({ timestamp: performance.now() - this.startTime, x, y, action })
  }

  stop(mapId: string): ReplayData {
    this.recording = false
    return {
      frames: this.frames,
      mapId,
      duration: performance.now() - this.startTime,
    }
  }
}
