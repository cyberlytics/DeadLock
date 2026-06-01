import { describe, it, expect, beforeEach, afterEach } from '@jest/globals'
import request from 'supertest'
import { createApp } from '../../src/app'
import { lobbies } from '../../src/services/lobby-state'

const { app } = createApp()
const CODE_RE = /^[A-Z0-9]{6}$/

beforeEach(() => lobbies.clear())
afterEach(() => lobbies.clear())

describe('POST /api/lobby', () => {
  it('returns 200 with a lobbyId', async () => {
    const res = await request(app).post('/api/lobby')
    expect(res.status).toBe(200)
    expect(res.body).toHaveProperty('lobbyId')
  })

  it('lobbyId is exactly 6 uppercase alphanumeric characters', async () => {
    const res = await request(app).post('/api/lobby')
    expect(res.body.lobbyId).toMatch(CODE_RE)
  })

  it('creates different codes on successive requests', async () => {
    const [r1, r2] = await Promise.all([
      request(app).post('/api/lobby'),
      request(app).post('/api/lobby'),
    ])
    expect(r1.body.lobbyId).not.toBe(r2.body.lobbyId)
  })

  it('registers the lobby in the shared lobby map', async () => {
    const res = await request(app).post('/api/lobby')
    const { lobbyId } = res.body as { lobbyId: string }
    expect(lobbies.has(lobbyId)).toBe(true)
  })

  it('new lobby starts empty and not matchStarted', async () => {
    const res = await request(app).post('/api/lobby')
    const { lobbyId } = res.body as { lobbyId: string }
    const lobby = lobbies.get(lobbyId)!
    expect(lobby.players).toEqual([])
    expect(lobby.matchStarted).toBe(false)
  })
})
