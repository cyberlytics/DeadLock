import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import jwt from 'jsonwebtoken'
import { createApp } from '../../src/app'
import { MatchModel } from '../../src/models/Match'

jest.setTimeout(30000)

let mongod: MongoMemoryServer
const SECRET = 'test-secret'
const { app } = createApp()

beforeAll(async () => {
  process.env.JWT_SECRET = SECRET
  mongod = await MongoMemoryServer.create()
  await mongoose.connect(mongod.getUri())
})

afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})

afterEach(async () => {
  await MatchModel.deleteMany({})
})

function authCookie(userId: string): string {
  const token = jwt.sign({ userId }, SECRET, { expiresIn: '1h' })
  return `token=${token}`
}

async function seedMatch(
  userId: mongoose.Types.ObjectId,
  overrides: Partial<{
    result: 'win' | 'loss' | 'draw'
    mapId: string
    mode: 'local' | 'online' | 'single'
    roundsWonAttacker: number
    roundsWonDefender: number
    durationSeconds: number
    flagged: boolean
  }> = {},
) {
  return MatchModel.create({
    userId,
    mapId: overrides.mapId ?? 'map-1',
    mode: overrides.mode ?? 'local',
    roundsPlayed: 3,
    roundsWonAttacker: overrides.roundsWonAttacker ?? 2,
    roundsWonDefender: overrides.roundsWonDefender ?? 1,
    result: overrides.result ?? 'win',
    durationSeconds: overrides.durationSeconds ?? 60,
    flagged: overrides.flagged ?? false,
  })
}

describe('GET /api/matches/me', () => {
  it('returns 401 without authentication', async () => {
    const res = await request(app).get('/api/matches/me')
    expect(res.status).toBe(401)
  })

  it('returns 200 and an empty array when the user has no matches', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .get('/api/matches/me')
      .set('Cookie', authCookie(userId))
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('returns only the authenticated user\'s own matches', async () => {
    const userId = new mongoose.Types.ObjectId()
    const otherId = new mongoose.Types.ObjectId()
    await seedMatch(userId)
    await seedMatch(otherId)

    const res = await request(app)
      .get('/api/matches/me')
      .set('Cookie', authCookie(userId.toString()))
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
  })

  it('returns matches sorted by createdAt descending (newest first)', async () => {
    const userId = new mongoose.Types.ObjectId()
    await seedMatch(userId, { result: 'loss' })
    await new Promise(r => setTimeout(r, 20))
    await seedMatch(userId, { result: 'win' })

    const res = await request(app)
      .get('/api/matches/me')
      .set('Cookie', authCookie(userId.toString()))
    expect(res.status).toBe(200)
    expect(res.body[0].result).toBe('win')
    expect(res.body[1].result).toBe('loss')
  })

  it('returns the expected fields per match', async () => {
    const userId = new mongoose.Types.ObjectId()
    await seedMatch(userId, { mapId: 'cavern', mode: 'online', result: 'win', durationSeconds: 90 })

    const res = await request(app)
      .get('/api/matches/me')
      .set('Cookie', authCookie(userId.toString()))
    const match = res.body[0]
    expect(match).toHaveProperty('id')
    expect(match).toHaveProperty('mapId', 'cavern')
    expect(match).toHaveProperty('mode', 'online')
    expect(match).toHaveProperty('result', 'win')
    expect(match).toHaveProperty('roundsPlayed')
    expect(match).toHaveProperty('roundsWonAttacker')
    expect(match).toHaveProperty('roundsWonDefender')
    expect(match).toHaveProperty('durationSeconds', 90)
    expect(match).toHaveProperty('createdAt')
  })

  it('filters by result when ?result= is provided', async () => {
    const userId = new mongoose.Types.ObjectId()
    await seedMatch(userId, { result: 'win' })
    await seedMatch(userId, { result: 'loss' })
    await seedMatch(userId, { result: 'win' })

    const res = await request(app)
      .get('/api/matches/me?result=win')
      .set('Cookie', authCookie(userId.toString()))
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(2)
    expect(res.body.every((m: { result: string }) => m.result === 'win')).toBe(true)
  })

  it('paginates results (20 per page)', async () => {
    const userId = new mongoose.Types.ObjectId()
    await Promise.all(Array.from({ length: 25 }, () => seedMatch(userId)))

    const page1 = await request(app)
      .get('/api/matches/me?page=1')
      .set('Cookie', authCookie(userId.toString()))
    expect(page1.body).toHaveLength(20)

    const page2 = await request(app)
      .get('/api/matches/me?page=2')
      .set('Cookie', authCookie(userId.toString()))
    expect(page2.body).toHaveLength(5)
  })

  it('filters by mode when ?mode= is provided', async () => {
    const userId = new mongoose.Types.ObjectId()
    await seedMatch(userId, { mode: 'local' })
    await seedMatch(userId, { mode: 'online' })
    await seedMatch(userId, { mode: 'local' })

    const res = await request(app)
      .get('/api/matches/me?mode=local')
      .set('Cookie', authCookie(userId.toString()))
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(2)
    expect(res.body.every((m: { mode: string }) => m.mode === 'local')).toBe(true)
  })

  it('includes flagged matches in personal history', async () => {
    const userId = new mongoose.Types.ObjectId()
    await seedMatch(userId, { flagged: true })

    const res = await request(app)
      .get('/api/matches/me')
      .set('Cookie', authCookie(userId.toString()))
    expect(res.body).toHaveLength(1)
  })
})
