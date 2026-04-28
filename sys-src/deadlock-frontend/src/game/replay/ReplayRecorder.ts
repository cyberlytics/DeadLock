import type { CharacterAction, ReplayData, ReplayFrame } from '../types'

export class ReplayRecorder {
  private frames: ReplayFrame[] = []
  private startTime = 0
  private recording = false

  start() {
    this.frames = []
    this.startTime = performance.now()
    this.recording = true
  }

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
