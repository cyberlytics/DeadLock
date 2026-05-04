import { Application, Container, Graphics, Text } from 'pixi.js'

/**
 * Wiederverwendbares Countdown-Panel das sich auf app.stage legt (scrollt nicht mit).
 * Wird von AttackerScene (Spielerwechsel) und GameEngine (Neue Runde) genutzt.
 *
 * Aufruf:
 *   const cd = new CountdownOverlay(app, 'SPIELERWECHSEL', 3, () => { ... })
 *   cd.mount()   // zeigt das Panel und startet den Ticker
 *   cd.destroy() // räumt auf (wird intern bei Ablauf aufgerufen, kann aber auch extern erfolgen)
 */
export class CountdownOverlay {
  private app: Application
  private title: string
  private seconds: number
  private onDone: () => void

  private container: Container | null = null
  private countdownLabel: Text | null = null
  private remaining = 0
  private ticker: ((t: { deltaMS: number }) => void) | null = null

  constructor(app: Application, title: string, seconds: number, onDone: () => void) {
    this.app = app
    this.title = title
    this.seconds = seconds
    this.remaining = seconds
    this.onDone = onDone
  }

  mount() {
    const sw = this.app.screen.width
    const sh = this.app.screen.height

    this.container = new Container()

    // Abdunkelnder Hintergrund über der gesamten Spielfläche
    const bg = new Graphics()
    bg.rect(0, 0, sw, sh).fill({ color: 0x000000, alpha: 0.55 })
    this.container.addChild(bg)

    // Zentriertes Panel
    const panelW = 320
    const panelH = 200
    const px = (sw - panelW) / 2
    const py = (sh - panelH) / 2

    const panel = new Graphics()
    panel.rect(px, py, panelW, panelH).fill(0x1A1A18)
    panel.rect(px, py, panelW, panelH).stroke({ color: 0x7F77DD, width: 2 })
    this.container.addChild(panel)

    // Titel-Text (konfigurierbar, z.B. "SPIELERWECHSEL" oder "NEUE RUNDE")
    const titleLabel = new Text({
      text: this.title,
      style: {
        fill: '#A09ACC',
        fontSize: 14,
        fontFamily: 'Space Mono, monospace',
        fontWeight: 'bold',
        letterSpacing: 3,
      },
    })
    titleLabel.anchor.set(0.5)
    titleLabel.x = sw / 2
    titleLabel.y = py + 52
    this.container.addChild(titleLabel)

    // Große Countdown-Zahl
    this.countdownLabel = new Text({
      text: String(this.seconds),
      style: {
        fill: '#7F77DD',
        fontSize: 80,
        fontFamily: 'Space Mono, monospace',
        fontWeight: 'bold',
      },
    })
    this.countdownLabel.anchor.set(0.5)
    this.countdownLabel.x = sw / 2
    this.countdownLabel.y = py + 130
    this.container.addChild(this.countdownLabel)

    this.app.stage.addChild(this.container)

    this.ticker = (t) => this.update(t.deltaMS / 1000)
    this.app.ticker.add(this.ticker)
  }

  private update(dt: number) {
    this.remaining -= dt

    if (this.countdownLabel) {
      this.countdownLabel.text = String(Math.max(1, Math.ceil(this.remaining)))
    }

    if (this.remaining <= 0) {
      this.destroy()
      this.onDone()
    }
  }

  destroy() {
    if (this.ticker) {
      this.app.ticker.remove(this.ticker)
      this.ticker = null
    }
    if (this.container) {
      this.app.stage.removeChild(this.container)
      this.container.destroy({ children: true })
      this.container = null
    }
  }
}
