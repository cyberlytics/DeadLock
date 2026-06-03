const SFX_DURATION: Partial<Record<string, number>> = {
  arrow: 1.0,
}

// Sounds that need a pre-loaded pool to avoid clone latency
const SFX_POOL_SIZE: Partial<Record<string, number>> = {
  arrow: 4,
  jump:  3,
}

const SFX_FILES: Record<string, string> = {
  jump:           '/sounds/Jump.wav',
  land:           '/sounds/Landung.wav',
  landHard:       '/sounds/Landung_hart.wav',
  die:            '/sounds/Tot.wav',
  goalReached:    '/sounds/Win.wav',
  trap:           '/sounds/Trap.wav',
  arrow:          '/sounds/Pfeil.wav',
  block:          '/sounds/Block.wav',
  ghostHit:       '/sounds/Ghost_hit.wav',
  ghostDie:       '/sounds/Geist_stirbt.wav',
  defenderLoses:  '/sounds/Defender_verliert.wav',
  buttonClick:    '/sounds/Button_Click.wav',
  lobbyJoin:      '/sounds/Lobby_erstellt_Spieler_erscheint.wav',
  gameStart:      '/sounds/Game_Start.wav',
  roundWin:       '/sounds/Runde_gewonnen.wav',
  roundLose:      '/sounds/Runde_verloren.wav',
  matchWin:       '/sounds/Victory_music.wav',
  matchLose:      '/sounds/Lose_music.wav',
  countdown:      '/sounds/start.wav',
}

const MUSIC_FILES: Record<string, string> = {
  menu:      '/sounds/Hauptmenue_loop.mp3',
  attacker:  '/sounds/Angriffmusic_loop.mp3',
  defender:  '/sounds/Verteidiger_loop.mp3',
}

class SoundManager {
  private sfx: Map<string, HTMLAudioElement> = new Map()
  private pool: Map<string, HTMLAudioElement[]> = new Map()
  private music: HTMLAudioElement | null = null
  private currentMusicKey: string | null = null
  private muted = false
  private sfxVolume = 0.7
  private musicVolume = 0.35

  preload() {
    for (const [key, src] of Object.entries(SFX_FILES)) {
      const poolSize = SFX_POOL_SIZE[key]
      if (poolSize) {
        const instances = Array.from({ length: poolSize }, () => {
          const a = new Audio(src)
          a.preload = 'auto'
          a.volume = this.sfxVolume
          return a
        })
        this.pool.set(key, instances)
      } else {
        const audio = new Audio(src)
        audio.preload = 'auto'
        audio.volume = this.sfxVolume
        this.sfx.set(key, audio)
      }
    }
  }

  play(key: string) {
    if (this.muted) return
    const maxDuration = SFX_DURATION[key]

    const pooled = this.pool.get(key)
    if (pooled) {
      const free = pooled.find(a => a.paused || a.ended) ?? pooled[0]
      free.currentTime = 0
      free.volume = this.sfxVolume
      free.play().catch(() => undefined)
      if (maxDuration) setTimeout(() => { free.pause() }, maxDuration * 1000)
      return
    }

    const src = this.sfx.get(key)
    if (!src) return
    const clone = src.cloneNode() as HTMLAudioElement
    clone.volume = this.sfxVolume
    clone.play().catch(() => undefined)
    if (maxDuration) setTimeout(() => { clone.pause() }, maxDuration * 1000)
  }

  playMusic(key: string, startAt = 0) {
    if (this.currentMusicKey === key) return
    this.stopMusic()
    const src = MUSIC_FILES[key]
    if (!src) return
    this.music = new Audio(src)
    this.music.loop = true
    this.music.volume = this.muted ? 0 : this.musicVolume
    if (startAt > 0) this.music.currentTime = startAt
    this.music.play().catch(() => undefined)
    this.currentMusicKey = key
  }

  fadeOutMusic(durationMs = 1500) {
    const track = this.music
    if (!track) return
    const steps = 30
    const stepMs = durationMs / steps
    const startVolume = track.volume
    let step = 0
    const timer = setInterval(() => {
      step++
      if (!this.music || this.music !== track || step >= steps) {
        clearInterval(timer)
        this.stopMusic()
        return
      }
      this.music.volume = Math.max(0, startVolume * (1 - step / steps))
    }, stepMs)
  }

  stopMusic() {
    if (this.music) {
      try { this.music.pause() } catch { /* jsdom / unsupported */ }
      this.music.currentTime = 0
      this.music = null
      this.currentMusicKey = null
    }
  }

  setMuted(value: boolean) {
    this.muted = value
    if (this.music) this.music.volume = value ? 0 : this.musicVolume
  }

  setSfxVolume(value: number) {
    this.sfxVolume = Math.max(0, Math.min(1, value))
  }

  setMusicVolume(value: number) {
    this.musicVolume = Math.max(0, Math.min(1, value))
    if (this.music && !this.muted) this.music.volume = this.musicVolume
  }

  isMuted() {
    return this.muted
  }
}

export const soundManager = new SoundManager()
