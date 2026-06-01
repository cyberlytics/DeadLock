import {
  PLAYER_SPEED,
  PLAYER_W,
  PLAYER_H,
  DASH_SPEED,
  DASH_DURATION,
  DASH_COOLDOWN,
  TILE_SIZE,
  JUMP_HEIGHT_TILES,
  JUMP_BOOST_FACTOR,
  BOOST_JUMP_WINDOW,
} from '../types'

const GRAVITY = 1200  // px/s² — ergibt zusammen mit JUMP_HEIGHT_TILES ein "gutes Spielgefühl"

// JUMP_VELOCITY wird aus der Kinematik-Formel h = v²/(2g) abgeleitet:
// v = sqrt(2 * g * h), negativ weil Y-Achse nach unten zeigt
export const JUMP_VELOCITY = -Math.sqrt(2 * GRAVITY * JUMP_HEIGHT_TILES * TILE_SIZE)

// Boost-Sprung erreicht JUMP_BOOST_FACTOR-fache Höhe — aus derselben Formel folgt
// sqrt(JUMP_BOOST_FACTOR)-fache Geschwindigkeit.
export const JUMP_BOOST_VELOCITY =
  -Math.sqrt(2 * GRAVITY * JUMP_HEIGHT_TILES * JUMP_BOOST_FACTOR * TILE_SIZE)

// Immutabler Physik-Zustand — wird pro Frame von applyMovement neu erzeugt (keine Mutation)
export interface MovementState {
  x: number
  y: number
  vx: number
  vy: number
  onGround: boolean
  facing: 1 | -1       // 1 = rechts, -1 = links (für Sprite-Flip und Dash-Richtung)
  dashing: boolean
  dashTimer: number    // verbleibende Dash-Dauer in Sekunden
  dashCooldown: number // verbleibende Abklingzeit in Sekunden
  // Boost-Sprung (Doppel-Tap Leertaste):
  jumpWasHeld: boolean      // input.jump im vorigen Frame — für Edge-Detection
  jumpEdgeAge: number       // Sekunden seit letztem Drück-Edge der Leertaste
  boostAvailable: boolean   // true zwischen Abheben und Boost-Verbrauch / Landung
}

export function createMovementState(x: number, y: number): MovementState {
  return {
    x, y, vx: 0, vy: 0, onGround: false, facing: 1,
    dashing: false, dashTimer: 0, dashCooldown: 0,
    jumpWasHeld: false, jumpEdgeAge: Number.POSITIVE_INFINITY, boostAvailable: false,
  }
}

export interface InputState {
  left: boolean
  right: boolean
  jump: boolean
  dash: boolean
}

/**
 * Pure function — berechnet den nächsten MovementState aus aktuellem Zustand + Input.
 *
 * Kollisionsauflösung:
 *   SOLID  — blockiert von allen Seiten (Y + X)
 *   PLATFORM — blockiert nur von oben wenn der Spieler im letzten Frame noch darüber war
 *              (Einweg: von unten durchspringbar, X-Kollision ignoriert)
 */
export function applyMovement(
  state: MovementState,
  input: InputState,
  dt: number,
  isSolid: (tx: number, ty: number) => boolean,
  isPlatform: (tx: number, ty: number) => boolean = () => false,
): MovementState {
  const { x, y } = state
  let {
    vx, vy, onGround, facing, dashing, dashTimer, dashCooldown,
    jumpWasHeld, jumpEdgeAge, boostAvailable,
  } = state

  dashCooldown = Math.max(0, dashCooldown - dt)
  dashTimer = Math.max(0, dashTimer - dt)
  jumpEdgeAge += dt

  // Edge auf Leertaste: nur wenn im vorigen Frame nicht gehalten + jetzt gedrückt
  const isJumpEdge = input.jump && !jumpWasHeld

  if (dashTimer > 0) {
    // Dash läuft noch: Geschwindigkeit in Blickrichtung halten, Schwerkraft ignoriert
    vx = facing * DASH_SPEED
  } else {
    dashing = false
    if (input.dash && dashCooldown === 0) {
      // Dash auslösen: Timer + Cooldown setzen
      dashing = true
      dashTimer = DASH_DURATION
      dashCooldown = DASH_COOLDOWN
      vx = facing * DASH_SPEED
    } else {
      if (input.left) { vx = -PLAYER_SPEED; facing = -1 }
      else if (input.right) { vx = PLAYER_SPEED; facing = 1 }
      else vx = 0
    }
  }

  // Sprung-Logik (US: Boost-Jump per Doppel-Tap Leertaste am Boden):
  //  1. Edge am Boden, Boost armiert und im Fenster → Boost-Sprung, Boost verbraucht
  //  2. Edge am Boden, sonst → normaler Sprung, Boost armiert
  //  3. Edge in der Luft → ignoriert (kein Mid-Air-Boost; Boost armiert bleibt für die
  //     nächste Bodenberührung erhalten, sofern noch im Fenster)
  if (isJumpEdge && onGround) {
    if (boostAvailable && jumpEdgeAge < BOOST_JUMP_WINDOW) {
      vy = JUMP_BOOST_VELOCITY
      boostAvailable = false
    } else {
      vy = JUMP_VELOCITY
      boostAvailable = true
    }
    onGround = false
    jumpEdgeAge = 0
  } else if (isJumpEdge) {
    // Druck in der Luft: keine Wirkung auf vy; Timestamp aktualisieren, damit
    // ein direkt darauf folgender Bodentap nicht versehentlich als Boost zählt.
    jumpEdgeAge = 0
  }
  jumpWasHeld = input.jump

  // Schwerkraft wird während eines Dash nicht angewandt (horizontaler Glide-Effekt)
  if (!dashing) vy += GRAVITY * dt
  const newX = x + vx * dt
  const newY = y + vy * dt

  // Y-Kollision: alte X-Position für Spaltenbestimmung verwenden.
  // Würde newX verwendet, feuert der Floor-Check auf die Wand-Kachel wenn der Spieler
  // horizontal in eine Wand fährt und leicht unterhalb der Oberkante ist → "Hochschnell"-Bug.
  const colL_y = Math.floor(x / TILE_SIZE)
  const colR_y = Math.floor((x + PLAYER_W - 1) / TILE_SIZE)

  onGround = false
  let resolvedY = newY

  if (vy >= 0) {
    // Boden: beide untere Ecken prüfen
    const footRow = Math.floor((newY + PLAYER_H) / TILE_SIZE)
    if (isSolid(colL_y, footRow) || isSolid(colR_y, footRow)) {
      resolvedY = footRow * TILE_SIZE - PLAYER_H
      vy = 0
      onGround = true
    } else if (vy > 0 && (isPlatform(colL_y, footRow) || isPlatform(colR_y, footRow))) {
      // Einweg-Plattform: nur landen wenn Spieler-Unterkante im letzten Frame noch darüber war
      if (y + PLAYER_H <= footRow * TILE_SIZE) {
        resolvedY = footRow * TILE_SIZE - PLAYER_H
        vy = 0
        onGround = true
      }
    }
  } else {
    // Decke: beide obere Ecken prüfen
    const headRow = Math.floor(newY / TILE_SIZE)
    if (isSolid(colL_y, headRow) || isSolid(colR_y, headRow)) {
      resolvedY = (headRow + 1) * TILE_SIZE
      vy = 0
    }
  }

  // X-Kollision: resolved Y verwenden damit Zeilenbelegung korrekt ist
  const topRow = Math.floor(resolvedY / TILE_SIZE)
  const botRow = Math.floor((resolvedY + PLAYER_H - 1) / TILE_SIZE)

  let resolvedX = newX
  if (vx > 0) {
    const rightCol = Math.floor((newX + PLAYER_W - 1) / TILE_SIZE)
    if (isSolid(rightCol, topRow) || isSolid(rightCol, botRow)) {
      resolvedX = rightCol * TILE_SIZE - PLAYER_W
    }
  } else if (vx < 0) {
    const leftCol = Math.floor(newX / TILE_SIZE)
    if (isSolid(leftCol, topRow) || isSolid(leftCol, botRow)) {
      resolvedX = (leftCol + 1) * TILE_SIZE
    }
  }

  return {
    x: resolvedX, y: resolvedY, vx, vy, onGround, facing,
    dashing, dashTimer, dashCooldown,
    jumpWasHeld, jumpEdgeAge, boostAvailable,
  }
}
