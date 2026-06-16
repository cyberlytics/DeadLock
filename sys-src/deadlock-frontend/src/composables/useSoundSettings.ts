import { reactive } from 'vue'
import { soundManager } from '@/utils/sound-manager'

export interface SoundSettings {
  musicOn: boolean
  sfxVolume: number
  musicVolume: number
}

const STORAGE_KEY = 'dl-tweaks'

export function useSoundSettings() {
  const settings = reactive<SoundSettings>({
    musicOn: true,
    sfxVolume: 70,
    musicVolume: 35,
  })

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
      if (raw.musicOn    !== undefined) settings.musicOn    = raw.musicOn
      if (raw.sfxVolume  !== undefined) settings.sfxVolume  = raw.sfxVolume
      if (raw.musicVolume !== undefined) settings.musicVolume = raw.musicVolume
    } catch { /* ignore */ }
  }

  function save() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        ...raw,
        musicOn:     settings.musicOn,
        sfxVolume:   settings.sfxVolume,
        musicVolume: settings.musicVolume,
      }))
    } catch { /* ignore */ }
  }

  function apply() {
    soundManager.setMusicEnabled(settings.musicOn)
    soundManager.setSfxVolume(settings.sfxVolume / 100)
    soundManager.setMusicVolume(settings.musicVolume / 100)
  }

  function toggleMusic(onEnable?: () => void) {
    settings.musicOn = !settings.musicOn
    soundManager.setMusicEnabled(settings.musicOn)
    if (settings.musicOn) onEnable?.()
    else soundManager.stopMusic()
    save()
  }

  function onSfxVolume(e: Event) {
    settings.sfxVolume = Number((e.target as HTMLInputElement).value)
    soundManager.setSfxVolume(settings.sfxVolume / 100)
    save()
  }

  function onMusicVolume(e: Event) {
    settings.musicVolume = Number((e.target as HTMLInputElement).value)
    soundManager.setMusicVolume(settings.musicVolume / 100)
    save()
  }

  return { settings, load, save, apply, toggleMusic, onSfxVolume, onMusicVolume }
}
