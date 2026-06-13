import { describe, it, expect, vi, beforeEach } from 'vitest'
import { soundManager } from '@/utils/sound-manager'

type SoundManagerInternals = {
  ctx: unknown
  gainNode: unknown
  muted: boolean
  buffers: Map<string, unknown>
}

function internals() {
  return soundManager as unknown as SoundManagerInternals
}

describe('SoundManager.play() — per-sound GainNode cleanup', () => {
  let mockPerSoundGainNode: { gain: { value: number }; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }
  let mockMasterGainNode: { gain: { value: number }; connect: ReturnType<typeof vi.fn> }
  let mockSource: {
    buffer: null
    connect: ReturnType<typeof vi.fn>
    start: ReturnType<typeof vi.fn>
    stop: ReturnType<typeof vi.fn>
    addEventListener: ReturnType<typeof vi.fn>
  }
  let mockCtx: {
    state: string
    destination: object
    currentTime: number
    createGain: ReturnType<typeof vi.fn>
    createBufferSource: ReturnType<typeof vi.fn>
    resume: ReturnType<typeof vi.fn>
  }

  beforeEach(() => {
    mockPerSoundGainNode = { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() }
    mockMasterGainNode = { gain: { value: 0.7 }, connect: vi.fn() }
    mockSource = {
      buffer: null,
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      addEventListener: vi.fn(),
    }
    mockCtx = {
      state: 'running',
      destination: {},
      currentTime: 0,
      createGain: vi.fn().mockReturnValue(mockPerSoundGainNode),
      createBufferSource: vi.fn().mockReturnValue(mockSource),
      resume: vi.fn().mockResolvedValue(undefined),
    }

    const sm = internals()
    sm.ctx = mockCtx
    sm.gainNode = mockMasterGainNode
    sm.muted = false
    // 'land' has an SFX_GAIN entry → play() creates a per-sound GainNode
    sm.buffers.set('land', {})
  })

  it('registers an ended listener on the BufferSource when a per-sound GainNode is created', () => {
    soundManager.play('land')

    const endedCall = mockSource.addEventListener.mock.calls
      .find(([event]: [string]) => event === 'ended')
    expect(endedCall).toBeDefined()
  })

  it('disconnects the per-sound GainNode when the source ends (prevents memory leak)', () => {
    soundManager.play('land')

    const endedCall = mockSource.addEventListener.mock.calls
      .find(([event]: [string]) => event === 'ended')
    const listener = endedCall?.[1] as (() => void) | undefined
    listener?.()

    expect(mockPerSoundGainNode.disconnect).toHaveBeenCalledOnce()
  })

  it('does not create a per-sound GainNode for sounds without SFX_GAIN (no disconnect needed)', () => {
    // 'jump' has no SFX_GAIN entry → no per-sound gainNode → no disconnect required
    internals().buffers.set('jump', {})
    soundManager.play('jump')

    expect(mockCtx.createGain).not.toHaveBeenCalled()
  })
})
