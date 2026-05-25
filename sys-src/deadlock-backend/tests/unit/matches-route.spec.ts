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

const validPayload = {
  map_id: 'map-1',
  mode: 'local' as const,
  rounds_played: 3,
  rounds_won_attacker: 2,
  rounds_won_defender: 1,
  result: 'win' as const,
  duration_seconds: 120,
}

describe('POST /api/matches', () => {
  it('returns 401 without authentication', async () => {
    const res = await request(app).post('/api/matches').send(validPayload)
    expect(res.status).toBe(401)
  })

  it('returns 201 for a valid match payload', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie(userId))
      .send(validPayload)
    expect(res.status).toBe(201)
  })

  it('returns 400 for a missing map_id', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const { map_id: _, ...rest } = validPayload
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie(userId))
      .send(rest)
    expect(res.status).toBe(400)
  })

  it('returns 400 for an invalid mode', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie(userId))
      .send({ ...validPayload, mode: 'invalid' })
    expect(res.status).toBe(400)
  })

  it('returns 400 for an invalid result value', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie(userId))
      .send({ ...validPayload, result: 'cheat' })
    expect(res.status).toBe(400)
  })

  it('flags a match with suspiciously short duration (< 5 s)', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie(userId))
      .send({ ...validPayload, duration_seconds: 4 })
    const match = await MatchModel.findOne({ userId: new mongoose.Types.ObjectId(userId) })
    expect(match?.flagged).toBe(true)
  })

  it('flags a match with too many rounds played (> 5)', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie(userId))
      .send({ ...validPayload, rounds_played: 6 })
    const match = await MatchModel.findOne({ userId: new mongoose.Types.ObjectId(userId) })
    expect(match?.flagged).toBe(true)
  })

  it('does not flag a normal match', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie(userId))
      .send(validPayload)
    const match = await MatchModel.findOne({ userId: new mongoose.Types.ObjectId(userId) })
    expect(match?.flagged).toBe(false)
  })
})
