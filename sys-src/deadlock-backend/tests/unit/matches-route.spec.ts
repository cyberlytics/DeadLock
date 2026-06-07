import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import jwt from 'jsonwebtoken'
import { createApp } from '../../src/app'
import { MatchModel } from '../../src/models/Match'
import { UserModel } from '../../src/models/User'
import { INITIAL_ELO } from '../../src/services/elo'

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
  await UserModel.deleteMany({})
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

describe('POST /api/matches — ELO updates', () => {
  it('increases attackerElo when attacker wins (roundsWonAttacker > roundsWonDefender)', async () => {
    const user = await UserModel.create({
      email: 'elo1@test.com', username: 'elouser1', passwordHash: 'x',
    })
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...validPayload, rounds_won_attacker: 2, rounds_won_defender: 1 })

    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerElo).toBeGreaterThan(INITIAL_ELO)
  })

  it('decreases attackerElo when defender wins (roundsWonDefender > roundsWonAttacker)', async () => {
    const user = await UserModel.create({
      email: 'elo2@test.com', username: 'elouser2', passwordHash: 'x',
    })
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...validPayload, rounds_won_attacker: 1, rounds_won_defender: 2, result: 'loss' })

    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerElo).toBeLessThan(INITIAL_ELO)
  })

  it('increases defenderElo when defender wins', async () => {
    const user = await UserModel.create({
      email: 'elo3@test.com', username: 'elouser3', passwordHash: 'x',
    })
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...validPayload, rounds_won_attacker: 1, rounds_won_defender: 2, result: 'loss' })

    const updated = await UserModel.findById(user._id)
    expect(updated?.defenderElo).toBeGreaterThan(INITIAL_ELO)
  })

  it('increments attackerMatchesPlayed and defenderMatchesPlayed after each match', async () => {
    const user = await UserModel.create({
      email: 'elo4@test.com', username: 'elouser4', passwordHash: 'x',
    })
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send(validPayload)
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send(validPayload)

    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerMatchesPlayed).toBe(2)
    expect(updated?.defenderMatchesPlayed).toBe(2)
  })

  it('does not update ELO for a flagged (suspicious) match', async () => {
    const user = await UserModel.create({
      email: 'elo5@test.com', username: 'elouser5', passwordHash: 'x',
    })
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...validPayload, duration_seconds: 2 }) // triggers flagged

    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerElo).toBe(INITIAL_ELO)
    expect(updated?.defenderElo).toBe(INITIAL_ELO)
    expect(updated?.attackerMatchesPlayed).toBe(0)
    expect(updated?.defenderMatchesPlayed).toBe(0)
  })
})
