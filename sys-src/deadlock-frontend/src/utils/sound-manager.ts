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

const MUSIC_VOLUME = 0.35
const SFX_VOLUME   = 0.7

class SoundManager {
  private sfx: Map<string, HTMLAudioElement> = new Map()
  private music: HTMLAudioElement | null = null
  private currentMusicKey: string | null = null
  private muted = false

  preload() {
    for (const [key, src] of Object.entries(SFX_FILES)) {
      const audio = new Audio(src)
      audio.preload = 'auto'
      audio.volume = SFX_VOLUME
      this.sfx.set(key, audio)
    }
  }

  play(key: string) {
    if (this.muted) return
    const src = this.sfx.get(key)
    if (!src) return
    const clone = src.cloneNode() as HTMLAudioElement
    clone.volume = SFX_VOLUME
    clone.play().catch(() => undefined)
  }

  playMusic(key: string) {
    if (this.currentMusicKey === key) return
    this.stopMusic()
    const src = MUSIC_FILES[key]
    if (!src) return
    this.music = new Audio(src)
    this.music.loop = true
    this.music.volume = this.muted ? 0 : MUSIC_VOLUME
    this.music.play().catch(() => undefined)
    this.currentMusicKey = key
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
    if (this.music) this.music.volume = value ? 0 : MUSIC_VOLUME
  }

  isMuted() {
    return this.muted
  }
}

export const soundManager = new SoundManager()
