// SFX played via Web Audio API (zero latency after preload)
// Music played via HTMLAudioElement (easier looping + seeking)

const SFX_DURATION: Partial<Record<string, number>> = {
  arrow: 1.0,
}

const SFX_OFFSET: Partial<Record<string, number>> = {
  arrow: 0.15,
}

// Per-sound volume multiplier (applied on top of global sfxVolume)
const SFX_GAIN: Partial<Record<string, number>> = {
  land:     2.0,
  landHard: 2.5,
}

const SFX_FILES: Record<string, string> = {
  jump:           '/sounds/Jump.wav',
  land:           '/sounds/Landung.wav',
  landHard:       '/sounds/Landung_hart.wav',
  die:            '/sounds/Tot.wav',
  goalReached:    '/sounds/Win.wav',
  trap:           '/sounds/Trap.wav',
  arrow:          '/sounds/Pfeil.wav',
  arrowHit:       '/sounds/Pfeil_getroffen.wav',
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
  private ctx: AudioContext | null = null
  private buffers: Map<string, AudioBuffer> = new Map()
  private gainNode: GainNode | null = null

  private music: HTMLAudioElement | null = null
  private currentMusicKey: string | null = null
  private pendingMusicKey: string | null = null
  private pendingMusicStartAt = 0
  private muted = false
  private sfxVolume = 0.7
  private musicVolume = 0.35

  preload() {
    try {
      this.ctx = new AudioContext()
      this.gainNode = this.ctx.createGain()
      this.gainNode.gain.value = this.sfxVolume
      this.gainNode.connect(this.ctx.destination)
    } catch {
      return
    }

    for (const [key, src] of Object.entries(SFX_FILES)) {
      fetch(src)
        .then(r => r.arrayBuffer())
        .then(buf => this.ctx!.decodeAudioData(buf))
        .then(decoded => this.buffers.set(key, decoded))
        .catch(() => undefined)
    }
  }

  play(key: string) {
    if (this.muted) return
    const buf = this.buffers.get(key)
    if (!buf || !this.ctx || !this.gainNode) return

    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => undefined)

    const source = this.ctx.createBufferSource()
    source.buffer = buf

    const perSoundGain = SFX_GAIN[key]
    if (perSoundGain) {
      const gainNode = this.ctx.createGain()
      gainNode.gain.value = perSoundGain
      source.connect(gainNode)
      gainNode.connect(this.gainNode)
    } else {
      source.connect(this.gainNode)
    }

    const offset = SFX_OFFSET[key] ?? 0
    const maxDuration = SFX_DURATION[key]
    source.start(0, offset)
    if (maxDuration) source.stop(this.ctx.currentTime + maxDuration)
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
    this.music.play().catch(() => {
      // Browser blocked autoplay — remember and retry on first interaction
      this.pendingMusicKey = key
      this.pendingMusicStartAt = startAt
    })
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
    this.pendingMusicKey = null
    if (this.music) {
      try { this.music.pause() } catch { /* jsdom */ }
      this.music.currentTime = 0
      this.music = null
      this.currentMusicKey = null
    }
  }

  resumeContext() {
    this.ctx?.resume().catch(() => undefined)
    // If music exists but was blocked (paused), just retry play() directly
    if (this.music && this.music.paused && !this.muted) {
      this.music.play().catch(() => undefined)
      return
    }
    // Fallback: pending key set before resume was called
    if (this.pendingMusicKey) {
      const key = this.pendingMusicKey
      const startAt = this.pendingMusicStartAt
      this.pendingMusicKey = null
      this.currentMusicKey = null
      this.playMusic(key, startAt)
    }
  }

  setMuted(value: boolean) {
    this.muted = value
    if (this.gainNode) this.gainNode.gain.value = value ? 0 : this.sfxVolume
    if (this.music) this.music.volume = value ? 0 : this.musicVolume
  }

  setSfxVolume(value: number) {
    this.sfxVolume = Math.max(0, Math.min(1, value))
    if (this.gainNode && !this.muted) this.gainNode.gain.value = this.sfxVolume
  }

  setMusicVolume(value: number) {
    this.musicVolume = Math.max(0, Math.min(1, value))
    if (this.music && !this.muted) this.music.volume = this.musicVolume
  }

  isMuted() { return this.muted }
}

export const soundManager = new SoundManager()
