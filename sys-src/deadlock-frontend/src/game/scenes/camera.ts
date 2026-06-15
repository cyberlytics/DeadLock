/**
 * Berechnet die Kameraposition so, dass der Zielpunkt (targetX/targetY in Weltkoordinaten)
 * auf dem Bildschirm zentriert wird, dabei aber nicht über die Weltgrenzen hinausläuft.
 * Passt die Welt vollständig auf den Bildschirm, wird sie zentriert (positive x/y möglich).
 */
export function computeCameraPosition(
  worldW: number,
  worldH: number,
  screenW: number,
  screenH: number,
  targetX: number,
  targetY: number,
): { x: number; y: number } {
  const x = worldW <= screenW
    ? (screenW - worldW) / 2
    : Math.min(0, Math.max(screenW - worldW, screenW / 2 - targetX))
  const y = worldH <= screenH
    ? (screenH - worldH) / 2
    : Math.min(0, Math.max(screenH - worldH, screenH / 2 - targetY))
  return { x, y }
}
