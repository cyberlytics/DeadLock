import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockSetMusicEnabled = vi.fn()
const mockSetSfxVolume = vi.fn()
const mockSetMusicVolume = vi.fn()
const mockStopMusic = vi.fn()

vi.mock('@/utils/sound-manager', () => ({
  soundManager: {
    setMusicEnabled: mockSetMusicEnabled,
    setSfxVolume: mockSetSfxVolume,
    setMusicVolume: mockSetMusicVolume,
    stopMusic: mockStopMusic,
  },
}))

const { useSoundSettings } = await import('@/composables/useSoundSettings')

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('useSoundSettings — load()', () => {
  it('reads musicOn, sfxVolume, musicVolume from dl-tweaks', () => {
    localStorage.setItem('dl-tweaks', JSON.stringify({ musicOn: false, sfxVolume: 50, musicVolume: 20 }))
    const { settings, load } = useSoundSettings()
    load()
    expect(settings.musicOn).toBe(false)
    expect(settings.sfxVolume).toBe(50)
    expect(settings.musicVolume).toBe(20)
  })

  it('keeps defaults when localStorage has no sound keys', () => {
    localStorage.setItem('dl-tweaks', JSON.stringify({ scanlines: false }))
    const { settings, load } = useSoundSettings()
    load()
    expect(settings.musicOn).toBe(true)
    expect(settings.sfxVolume).toBe(70)
    expect(settings.musicVolume).toBe(35)
  })
})

describe('useSoundSettings — save()', () => {
  it('merges sound keys into existing dl-tweaks without overwriting other keys', () => {
    localStorage.setItem('dl-tweaks', JSON.stringify({ scanlines: false, colorMode: 'void' }))
    const { settings, save } = useSoundSettings()
    settings.sfxVolume = 40
    save()
    const saved = JSON.parse(localStorage.getItem('dl-tweaks')!)
    expect(saved.scanlines).toBe(false)
    expect(saved.colorMode).toBe('void')
    expect(saved.sfxVolume).toBe(40)
  })
})

describe('useSoundSettings — apply()', () => {
  it('calls setMusicEnabled, setSfxVolume, setMusicVolume on soundManager', () => {
    const { settings, apply } = useSoundSettings()
    settings.musicOn = false
    settings.sfxVolume = 60
    settings.musicVolume = 25
    apply()
    expect(mockSetMusicEnabled).toHaveBeenCalledWith(false)
    expect(mockSetSfxVolume).toHaveBeenCalledWith(0.6)
    expect(mockSetMusicVolume).toHaveBeenCalledWith(0.25)
  })
})

describe('useSoundSettings — toggleMusic()', () => {
  it('disables music and calls stopMusic when toggling off', () => {
    const { settings, toggleMusic } = useSoundSettings()
    settings.musicOn = true
    toggleMusic()
    expect(settings.musicOn).toBe(false)
    expect(mockSetMusicEnabled).toHaveBeenCalledWith(false)
    expect(mockStopMusic).toHaveBeenCalledOnce()
  })

  it('enables music and calls onEnable callback when toggling on', () => {
    const { settings, toggleMusic } = useSoundSettings()
    settings.musicOn = false
    const onEnable = vi.fn()
    toggleMusic(onEnable)
    expect(settings.musicOn).toBe(true)
    expect(mockSetMusicEnabled).toHaveBeenCalledWith(true)
    expect(onEnable).toHaveBeenCalledOnce()
  })

  it('saves settings to localStorage after toggle', () => {
    const { toggleMusic } = useSoundSettings()
    toggleMusic()
    const saved = JSON.parse(localStorage.getItem('dl-tweaks') || '{}')
    expect(saved.musicOn).toBeDefined()
  })
})
