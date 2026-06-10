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

  it('stores a custom name when provided', async () => {
    const res = await request(app)
      .post('/api/lobby')
      .send({ name: 'My Custom Room' })
      .set('Content-Type', 'application/json')
    const { lobbyId } = res.body as { lobbyId: string }
    expect(lobbies.get(lobbyId)!.name).toBe('My Custom Room')
  })

  it('generates a default name when none is provided', async () => {
    const res = await request(app).post('/api/lobby')
    const { lobbyId } = res.body as { lobbyId: string }
    expect(lobbies.get(lobbyId)!.name).toMatch(/^Room#\d+$/)
  })

  it('creates a private lobby when a password is provided', async () => {
    const res = await request(app)
      .post('/api/lobby')
      .send({ password: 'secret' })
      .set('Content-Type', 'application/json')
    const { lobbyId } = res.body as { lobbyId: string }
    expect(lobbies.get(lobbyId)!.isPrivate).toBe(true)
  })

  it('creates a public lobby when no password is provided', async () => {
    const res = await request(app).post('/api/lobby')
    const { lobbyId } = res.body as { lobbyId: string }
    expect(lobbies.get(lobbyId)!.isPrivate).toBe(false)
  })
})

describe('GET /api/lobby', () => {
  it('returns 200 with a lobbies array', async () => {
    const res = await request(app).get('/api/lobby')
    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.lobbies)).toBe(true)
  })

  it('returns an empty array when no lobbies exist', async () => {
    const res = await request(app).get('/api/lobby')
    expect(res.body.lobbies).toHaveLength(0)
  })

  it('includes id, name, playerCount, isFull, isPrivate for each lobby', async () => {
    await request(app)
      .post('/api/lobby')
      .send({ name: 'Test Room' })
      .set('Content-Type', 'application/json')

    const res = await request(app).get('/api/lobby')
    const entry = res.body.lobbies[0] as Record<string, unknown>
    expect(entry).toHaveProperty('id')
    expect(entry).toHaveProperty('name', 'Test Room')
    expect(entry).toHaveProperty('playerCount', 0)
    expect(entry).toHaveProperty('isFull', false)
    expect(entry).toHaveProperty('isPrivate', false)
  })

  it('does not expose the room password in the list', async () => {
    await request(app)
      .post('/api/lobby')
      .send({ password: 'secret' })
      .set('Content-Type', 'application/json')

    const res = await request(app).get('/api/lobby')
    const entry = res.body.lobbies[0] as Record<string, unknown>
    expect(entry).not.toHaveProperty('password')
  })

  it('marks a lobby with 2 players as isFull: true', async () => {
    const createRes = await request(app).post('/api/lobby')
    const { lobbyId } = createRes.body as { lobbyId: string }
    lobbies.get(lobbyId)!.players.push(
      { id: 's-1', name: 'Alice', status: 'connected' },
      { id: 's-2', name: 'Bob', status: 'connected' },
    )

    const res = await request(app).get('/api/lobby')
    const found = (res.body.lobbies as Array<{ id: string; isFull: boolean }>)
      .find(l => l.id === lobbyId)
    expect(found?.isFull).toBe(true)
  })

  it('shows correct playerCount for a lobby with one player', async () => {
    const createRes = await request(app).post('/api/lobby')
    const { lobbyId } = createRes.body as { lobbyId: string }
    lobbies.get(lobbyId)!.players.push({ id: 's-1', name: 'Alice', status: 'connected' })

    const res = await request(app).get('/api/lobby')
    const found = (res.body.lobbies as Array<{ id: string; playerCount: number }>)
      .find(l => l.id === lobbyId)
    expect(found?.playerCount).toBe(1)
  })

  it('marks a private lobby as isPrivate: true', async () => {
    await request(app)
      .post('/api/lobby')
      .send({ password: 'hunter2' })
      .set('Content-Type', 'application/json')

    const res = await request(app).get('/api/lobby')
    const entry = res.body.lobbies[0] as { isPrivate: boolean }
    expect(entry.isPrivate).toBe(true)
  })

  it('exposes an inProgress flag for each lobby', async () => {
    await request(app).post('/api/lobby')
    const res = await request(app).get('/api/lobby')
    const entry = res.body.lobbies[0] as Record<string, unknown>
    expect(entry).toHaveProperty('inProgress')
  })

  it('marks a lobby with matchStarted: true as inProgress: true', async () => {
    const createRes = await request(app).post('/api/lobby')
    const { lobbyId } = createRes.body as { lobbyId: string }
    lobbies.get(lobbyId)!.matchStarted = true

    const res = await request(app).get('/api/lobby')
    const found = (res.body.lobbies as Array<{ id: string; inProgress: boolean }>)
      .find(l => l.id === lobbyId)
    expect(found?.inProgress).toBe(true)
  })

  it('marks a lobby with matchStarted: false as inProgress: false', async () => {
    const createRes = await request(app).post('/api/lobby')
    const { lobbyId } = createRes.body as { lobbyId: string }

    const res = await request(app).get('/api/lobby')
    const found = (res.body.lobbies as Array<{ id: string; inProgress: boolean }>)
      .find(l => l.id === lobbyId)
    expect(found?.inProgress).toBe(false)
  })
})

describe('GET /api/lobby/:id', () => {
  it('returns 200 with lobby metadata when the lobby exists', async () => {
    const createRes = await request(app)
      .post('/api/lobby')
      .send({ name: 'Lookup Room' })
      .set('Content-Type', 'application/json')
    const { lobbyId } = createRes.body as { lobbyId: string }

    const res = await request(app).get(`/api/lobby/${lobbyId}`)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      id: lobbyId,
      name: 'Lookup Room',
      isPrivate: false,
      isFull: false,
      inProgress: false,
    })
  })

  it('returns isPrivate: true for a password-protected lobby', async () => {
    const createRes = await request(app)
      .post('/api/lobby')
      .send({ password: 'hunter2' })
      .set('Content-Type', 'application/json')
    const { lobbyId } = createRes.body as { lobbyId: string }

    const res = await request(app).get(`/api/lobby/${lobbyId}`)
    expect(res.body.isPrivate).toBe(true)
  })

  it('does not expose the password field even for a private lobby', async () => {
    const createRes = await request(app)
      .post('/api/lobby')
      .send({ password: 'hunter2' })
      .set('Content-Type', 'application/json')
    const { lobbyId } = createRes.body as { lobbyId: string }

    const res = await request(app).get(`/api/lobby/${lobbyId}`)
    expect(res.body).not.toHaveProperty('password')
  })

  it('returns 404 when the lobby does not exist', async () => {
    const res = await request(app).get('/api/lobby/ZZZ999')
    expect(res.status).toBe(404)
  })

  it('returns 400 for an invalid lobby id format', async () => {
    const res = await request(app).get('/api/lobby/not-a-code')
    expect(res.status).toBe(400)
  })
})

describe('POST /api/lobby — input length validation', () => {
  it('rejects a room name longer than 40 characters with HTTP 400', async () => {
    const tooLong = 'A'.repeat(41)
    const res = await request(app)
      .post('/api/lobby')
      .send({ name: tooLong })
      .set('Content-Type', 'application/json')
    expect(res.status).toBe(400)
  })

  it('accepts a room name of exactly 40 characters', async () => {
    const exact = 'A'.repeat(40)
    const res = await request(app)
      .post('/api/lobby')
      .send({ name: exact })
      .set('Content-Type', 'application/json')
    expect(res.status).toBe(200)
  })

  it('rejects a password longer than 72 characters with HTTP 400', async () => {
    const tooLong = 'p'.repeat(73)
    const res = await request(app)
      .post('/api/lobby')
      .send({ password: tooLong })
      .set('Content-Type', 'application/json')
    expect(res.status).toBe(400)
  })

  it('accepts a password of exactly 72 characters', async () => {
    const exact = 'p'.repeat(72)
    const res = await request(app)
      .post('/api/lobby')
      .send({ password: exact })
      .set('Content-Type', 'application/json')
    expect(res.status).toBe(200)
  })

  it('does not create a lobby when validation fails', async () => {
    const tooLong = 'A'.repeat(41)
    await request(app)
      .post('/api/lobby')
      .send({ name: tooLong })
      .set('Content-Type', 'application/json')
    expect(lobbies.size).toBe(0)
  })

  it('rejects a non-string name with HTTP 400', async () => {
    const res = await request(app)
      .post('/api/lobby')
      .send({ name: { evil: true } })
      .set('Content-Type', 'application/json')
    expect(res.status).toBe(400)
    expect(lobbies.size).toBe(0)
  })

  it('rejects a non-string password with HTTP 400', async () => {
    const res = await request(app)
      .post('/api/lobby')
      .send({ password: 12345 })
      .set('Content-Type', 'application/json')
    expect(res.status).toBe(400)
    expect(lobbies.size).toBe(0)
  })
})
