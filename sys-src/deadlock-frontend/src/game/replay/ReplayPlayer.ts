import type { ReplayData, ReplayFrame } from '../types'

export class ReplayPlayer {
  private data: ReplayData
  private elapsed = 0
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

  tick(dt: number): ReplayFrame | null {
    if (this.done) return null
    this.elapsed += dt * 1000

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
