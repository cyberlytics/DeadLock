import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { soundManager } from '@/utils/sound-manager'

type SoundManagerInternals = {
  ctx: unknown
  gainNode: unknown
  muted: boolean
  musicVolume: number
  music: { volume: number } | null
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
      .find((args) => args[0] === 'ended')
    expect(endedCall).toBeDefined()
  })

  it('disconnects the per-sound GainNode when the source ends (prevents memory leak)', () => {
    soundManager.play('land')

    const endedCall = mockSource.addEventListener.mock.calls
      .find((args) => args[0] === 'ended')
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

describe('SoundManager — musicEnabled gate', () => {
  beforeEach(() => {
    vi.stubGlobal('Audio', vi.fn().mockReturnValue({
      loop: false, volume: 0, currentTime: 0,
      play: vi.fn().mockResolvedValue(undefined),
    }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    // reset to default so other tests are unaffected
    soundManager.setMusicEnabled(true)
  })

  it('playMusic() does not create an Audio element when musicEnabled is false', () => {
    soundManager.setMusicEnabled(false)
    soundManager.playMusic('menu')
    expect(internals().music).toBeNull()
  })

  it('playMusic() starts music when musicEnabled is true', () => {
    soundManager.setMusicEnabled(true)
    soundManager.playMusic('menu')
    expect(internals().music).not.toBeNull()
  })

  it('setMusicEnabled(false) stops currently playing music immediately', () => {
    soundManager.setMusicEnabled(true)
    soundManager.playMusic('menu')
    expect(internals().music).not.toBeNull()
    soundManager.setMusicEnabled(false)
    expect(internals().music).toBeNull()
  })
})

describe('SoundManager.play() — buttonClick duration cap', () => {
  let mockSource: { buffer: null; connect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; addEventListener: ReturnType<typeof vi.fn> }
  let mockMasterGainNode: { gain: { value: number }; connect: ReturnType<typeof vi.fn> }
  let mockCtx: { state: string; destination: object; currentTime: number; createGain: ReturnType<typeof vi.fn>; createBufferSource: ReturnType<typeof vi.fn>; resume: ReturnType<typeof vi.fn> }

  beforeEach(() => {
    mockSource = { buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn(), addEventListener: vi.fn() }
    mockMasterGainNode = { gain: { value: 0.7 }, connect: vi.fn() }
    mockCtx = {
      state: 'running', destination: {}, currentTime: 0,
      createGain: vi.fn().mockReturnValue({ gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() }),
      createBufferSource: vi.fn().mockReturnValue(mockSource),
      resume: vi.fn().mockResolvedValue(undefined),
    }
    const sm = internals()
    sm.ctx = mockCtx
    sm.gainNode = mockMasterGainNode
    sm.muted = false
    sm.buffers.set('buttonClick', {})
  })

  it('calls source.stop() with a short duration so the second ghost click is cut off', () => {
    soundManager.play('buttonClick')
    expect(mockSource.stop).toHaveBeenCalledOnce()
  })
})

describe('SoundManager.setMusicMuted() — music-only toggle', () => {
  let mockGainNode: { gain: { value: number }; connect: ReturnType<typeof vi.fn> }

  beforeEach(() => {
    mockGainNode = { gain: { value: 0.7 }, connect: vi.fn() }
    const sm = internals()
    sm.gainNode = mockGainNode
    sm.muted = false
    sm.musicVolume = 0.35
    sm.music = { volume: 0.35 }
  })

  it('silences the music element without touching the SFX gainNode', () => {
    soundManager.setMusicMuted(true)

    expect(internals().music?.volume).toBe(0)
    // SFX gainNode must remain at its current value
    expect(mockGainNode.gain.value).toBe(0.7)
  })

  it('restores music volume when unmuted', () => {
    soundManager.setMusicMuted(true)
    soundManager.setMusicMuted(false)

    expect(internals().music?.volume).toBe(0.35)
  })

  it('does not throw when no music element is loaded', () => {
    internals().music = null
    expect(() => soundManager.setMusicMuted(true)).not.toThrow()
  })

  it('play() still works (SFX not blocked) after setMusicMuted(true)', () => {
    const mockCtx = {
      state: 'running',
      destination: {},
      currentTime: 0,
      createGain: vi.fn().mockReturnValue({ gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() }),
      createBufferSource: vi.fn().mockReturnValue({
        buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn(), addEventListener: vi.fn(),
      }),
      resume: vi.fn().mockResolvedValue(undefined),
    }
    internals().ctx = mockCtx
    internals().buffers.set('jump', {})

    soundManager.setMusicMuted(true)
    soundManager.play('jump')

    expect(mockCtx.createBufferSource).toHaveBeenCalledOnce()
  })
})
