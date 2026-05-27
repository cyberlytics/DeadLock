import { Application, Container, Graphics, Text, Rectangle } from 'pixi.js'

export class WinScreen {
  private app: Application
  private winner: 'attacker' | 'defender'
  private onRestart: () => void
  private onMainMenu: () => void

  private container: Container | null = null

  constructor(
    app: Application,
    winner: 'attacker' | 'defender',
    onRestart: () => void,
    onMainMenu: () => void,
  ) {
    this.app = app
    this.winner = winner
    this.onRestart = onRestart
    this.onMainMenu = onMainMenu
  }

  mount() {
    const sw = this.app.screen.width
    const sh = this.app.screen.height

    // Verteidiger-Sieg = Angreifer hat alle Match-Leben verloren → aus Spielersicht "Game Over".
    const accentColor = this.winner === 'attacker' ? 0x7F77DD : 0xE24B4A
    const accentHex   = this.winner === 'attacker' ? '#7F77DD' : '#E24B4A'
    const winnerText  = this.winner === 'attacker' ? 'ANGREIFER GEWINNT' : 'GAME OVER'

    this.container = new Container()

    // Dunkler Hintergrund
    const bg = new Graphics()
    bg.rect(0, 0, sw, sh).fill({ color: 0x000000, alpha: 0.80 })
    this.container.addChild(bg)

    // Panel
    const panelW = 420
    const panelH = 280
    const px = (sw - panelW) / 2
    const py = (sh - panelH) / 2

    const panel = new Graphics()
    panel.rect(px, py, panelW, panelH).fill(0x1A1A18)
    panel.rect(px, py, panelW, panelH).stroke({ color: accentColor, width: 3 })
    this.container.addChild(panel)

    // Gewinner-Text
    const winLabel = new Text({
      text: winnerText,
      style: {
        fill: accentHex,
        fontSize: 22,
        fontFamily: 'Space Mono, monospace',
        fontWeight: 'bold',
        letterSpacing: 3,
      },
    })
    winLabel.anchor.set(0.5)
    winLabel.x = sw / 2
    winLabel.y = py + 88
    this.container.addChild(winLabel)

    // Trennlinie
    const line = new Graphics()
    line.rect(px + 40, py + 118, panelW - 80, 1).fill({ color: accentColor, alpha: 0.3 })
    this.container.addChild(line)

    const btnH   = 48
    const btnY   = py + 192

    if (this.winner === 'defender') {
      // GAME OVER: das Match ist endgültig vorbei — kein Neustart, nur zurück ins Menü.
      const btnW = 220
      this.addButton(sw / 2 - btnW / 2, btnY, btnW, btnH, 'HAUPTMENÜ', accentColor, accentHex, true, () => {
        this.destroy(); this.onMainMenu()
      })
    } else {
      // Angreifer-Sieg: Neustart + Hauptmenü.
      const btnW   = 175
      const btnGap = 16
      const leftX  = sw / 2 - btnGap / 2 - btnW
      const rightX = sw / 2 + btnGap / 2
      this.addButton(leftX,  btnY, btnW, btnH, 'NEUSTART',   accentColor, accentHex, true,  () => { this.destroy(); this.onRestart() })
      this.addButton(rightX, btnY, btnW, btnH, 'HAUPTMENÜ',  accentColor, accentHex, false, () => { this.destroy(); this.onMainMenu() })
    }

    this.app.stage.addChild(this.container)
  }

  private addButton(
    x: number, y: number,
    w: number, h: number,
    label: string,
    accentColor: number,
    accentHex: string,
    filled: boolean,
    onClick: () => void,
  ) {
    const btn = new Container()
    btn.x = x
    btn.y = y
    btn.eventMode = 'static'
    btn.cursor = 'pointer'
    btn.hitArea = new Rectangle(0, 0, w, h)

    const bg = new Graphics()
    if (filled) {
      bg.rect(0, 0, w, h).fill(accentColor)
    } else {
      bg.rect(0, 0, w, h).fill({ color: 0x000000, alpha: 0.01 })
      bg.rect(0, 0, w, h).stroke({ color: accentColor, width: 2 })
    }
    btn.addChild(bg)

    const text = new Text({
      text: label,
      style: {
        fill: filled ? '#1A1A18' : accentHex,
        fontSize: 12,
        fontFamily: 'Space Mono, monospace',
        fontWeight: 'bold',
        letterSpacing: 2,
      },
    })
    text.anchor.set(0.5)
    text.x = w / 2
    text.y = h / 2
    btn.addChild(text)

    btn.on('pointerover',  () => { btn.alpha = 0.72 })
    btn.on('pointerout',   () => { btn.alpha = 1 })
    btn.on('pointerdown',  onClick)

    this.container!.addChild(btn)
  }

  destroy() {
    if (this.container) {
      this.app.stage.removeChild(this.container)
      this.container.destroy({ children: true })
      this.container = null
    }
  }
}
