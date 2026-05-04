import { Container, Graphics } from 'pixi.js'

const VIOLET = { body: 0x7F77DD, dark: 0x5B54A8, visor: 0xC8C4F4, accent: 0xF0EDE6 }
const TEAL   = { body: 0x1D9E75, dark: 0x157055, visor: 0x7DDDBE, accent: 0xF0EDE6 }

export class PlayerSprite {
  readonly container = new Container()
  private g = new Graphics()
  private colors: typeof VIOLET

  constructor(variant: 'violet' | 'teal' = 'violet') {
    this.colors = variant === 'violet' ? VIOLET : TEAL
    this.container.addChild(this.g)
    // Pivot in der horizontalen Mitte damit scale.x = ±1 korrekt spiegelt
    this.container.pivot.set(32, 0)
    this.draw()
  }

  // Nur Blickrichtung aktualisieren — keine Bewegungsanimation
  update(facing: 1 | -1) {
    this.container.scale.x = facing
  }

  private draw() {
    const g = this.g
    const c = this.colors

    // Antenne
    g.rect(30, 0, 4, 6).fill(c.body)
    g.rect(29, 0, 6, 3).fill(c.dark)

    // Kopf
    g.rect(14, 4, 36, 22).fill(c.body)

    // Visier
    g.rect(16, 12, 32, 8).fill(c.visor)

    // Torso
    g.rect(16, 24, 32, 24).fill(c.body)

    // Gürtel
    g.rect(16, 40, 32, 4).fill(c.dark)

    // Arme
    g.rect(8,  25, 9, 18).fill(c.body)
    g.rect(47, 25, 9, 18).fill(c.body)

    // Beine
    g.rect(19, 46, 9, 16).fill(c.dark)
    g.rect(34, 46, 9, 16).fill(c.dark)

    // Stiefel
    g.rect(19, 58, 9, 4).fill(c.accent)
    g.rect(34, 58, 9, 4).fill(c.accent)
  }
}
