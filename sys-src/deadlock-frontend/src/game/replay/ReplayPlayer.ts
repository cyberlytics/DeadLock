import type { ReplayData, ReplayFrame } from '../types'

/**
 * Gibt ein aufgezeichnetes Replay als Ghost wieder.
 * tick(dt) wird jeden Frame in DefenderScene aufgerufen und gibt den
 * aktuellen Frame (keine Interpolation — letzter Frame vor dem Timestamp) zurück.
 *
 * Strategie: frameIndex wandert vorwärts (kein Rücksprung) → O(1) pro Tick.
 */
export class ReplayPlayer {
  private data: ReplayData
  private elapsed = 0  // ms seit Replay-Start
  private frameIndex = 0
  done = false

  constructor(data: ReplayData) {
    this.data = data
  }

  reset() {
    this.elapsed = 0
    this.frameIndex = 0
    this.done = false
  }

  // dt in Sekunden (von DefenderScene) → *1000 für ms-Vergleich mit Timestamps
  tick(dt: number): ReplayFrame | null {
    if (this.done) return null
    this.elapsed += dt * 1000

    // frameIndex auf den letzten Frame vorschieben dessen Timestamp ≤ elapsed ist
    while (
      this.frameIndex < this.data.frames.length - 1 &&
      this.data.frames[this.frameIndex + 1].timestamp <= this.elapsed
    ) {
      this.frameIndex++
    }

    if (this.elapsed >= this.data.duration) this.done = true
    return this.data.frames[this.frameIndex] ?? null
  }
}
