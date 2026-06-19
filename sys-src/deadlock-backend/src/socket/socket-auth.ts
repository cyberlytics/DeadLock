import type { Socket } from 'socket.io'
import jwt from 'jsonwebtoken'
import { getJwtSecret } from '../utils/jwt-secret'

// Reads the JWT from the socket handshake cookie and verifies it, mirroring the
// REST `requireAuth` middleware. Same-origin socket connections send the
// httpOnly `token` cookie automatically. Returns null on any failure so callers
// can reject unauthenticated actions (e.g. joining the ranked queue).
export function authenticateSocket(socket: Socket): { userId: string } | null {
  const cookieHeader = socket.handshake.headers.cookie
  if (!cookieHeader) return null

  const token = parseCookie(cookieHeader, 'token')
  if (!token) return null

  const secret = getJwtSecret()
  try {
    const payload = jwt.verify(token, secret) as { userId: string }
    return { userId: payload.userId }
  } catch {
    return null
  }
}

function parseCookie(header: string, name: string): string | undefined {
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq === -1) continue
    if (part.slice(0, eq).trim() === name) {
      return decodeURIComponent(part.slice(eq + 1).trim())
    }
  }
  return undefined
}
