import { describe, it, expect } from '@jest/globals'
import type { Socket } from 'socket.io'
import jwt from 'jsonwebtoken'
import { authenticateSocket } from '../../src/socket/socket-auth'

const SECRET = process.env.JWT_SECRET ?? 'change-me-in-production'

function socketWithCookie(cookie?: string): Socket {
  return { handshake: { headers: cookie ? { cookie } : {} } } as unknown as Socket
}

describe('authenticateSocket', () => {
  it('returns the userId for a valid token cookie', () => {
    const token = jwt.sign({ userId: 'user-123' }, SECRET, { expiresIn: '24h' })
    const result = authenticateSocket(socketWithCookie(`token=${token}`))
    expect(result).toEqual({ userId: 'user-123' })
  })

  it('extracts the token even when other cookies are present', () => {
    const token = jwt.sign({ userId: 'user-9' }, SECRET, { expiresIn: '24h' })
    const cookie = `theme=dark; token=${token}; other=x`
    expect(authenticateSocket(socketWithCookie(cookie))).toEqual({ userId: 'user-9' })
  })

  it('returns null when no cookie header is present', () => {
    expect(authenticateSocket(socketWithCookie())).toBeNull()
  })

  it('returns null when the token cookie is missing', () => {
    expect(authenticateSocket(socketWithCookie('theme=dark'))).toBeNull()
  })

  it('returns null for a token signed with a different secret', () => {
    const token = jwt.sign({ userId: 'user-1' }, 'wrong-secret', { expiresIn: '24h' })
    expect(authenticateSocket(socketWithCookie(`token=${token}`))).toBeNull()
  })

  it('returns null for an expired token', () => {
    const token = jwt.sign({ userId: 'user-1' }, SECRET, { expiresIn: -1 })
    expect(authenticateSocket(socketWithCookie(`token=${token}`))).toBeNull()
  })
})
