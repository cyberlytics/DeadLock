import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import jwt from 'jsonwebtoken'
import { createApp } from '../../src/app'
import { UserModel } from '../../src/models/User'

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
  await UserModel.deleteMany({})
})

function authCookie(userId: string): string {
  const token = jwt.sign({ userId }, SECRET, { expiresIn: '1h' })
  return `token=${token}`
}

describe('GET /api/stats/rank', () => {
  it('returns 401 without authentication', async () => {
    const res = await request(app).get('/api/stats/rank')
    expect(res.status).toBe(401)
  })

  it('returns 404 when the user does not exist in the database', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString()
    const res = await request(app).get('/api/stats/rank').set('Cookie', authCookie(fakeId))
    expect(res.status).toBe(404)
  })

  it('returns attackerRank: 1 when the user has the highest attackerElo', async () => {
    const user = await UserModel.create({
      email: 'rank1@test.com', username: 'rankuser1', passwordHash: 'x', attackerElo: 1200,
    })
    await UserModel.create({
      email: 'rank2@test.com', username: 'rankuser2', passwordHash: 'x', attackerElo: 900,
    })
    const res = await request(app)
      .get('/api/stats/rank')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
    expect(res.status).toBe(200)
    expect(res.body.attackerRank).toBe(1)
  })

  it('returns attackerRank: 2 when exactly one played user has a higher attackerElo', async () => {
    await UserModel.create({
      email: 'rank3@test.com', username: 'rankuser3', passwordHash: 'x',
      attackerElo: 1300, attackerMatchesPlayed: 2,
    })
    const user = await UserModel.create({
      email: 'rank4@test.com', username: 'rankuser4', passwordHash: 'x',
      attackerElo: 1100, attackerMatchesPlayed: 2,
    })
    const res = await request(app)
      .get('/api/stats/rank')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
    expect(res.status).toBe(200)
    expect(res.body.attackerRank).toBe(2)
  })

  it('does not count never-played users (default ELO) toward the rank', async () => {
    // Idle accounts that never played a ranked match stay at the default ELO.
    for (let i = 0; i < 3; i++) {
      await UserModel.create({ email: `idle${i}@test.com`, username: `idle${i}`, passwordHash: 'x' })
    }
    // A player who actually played ranked and dropped below the default ELO.
    const user = await UserModel.create({
      email: 'played@test.com', username: 'playeduser', passwordHash: 'x',
      attackerElo: 900, attackerMatchesPlayed: 3,
      defenderElo: 900, defenderMatchesPlayed: 3,
    })
    const res = await request(app)
      .get('/api/stats/rank')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
    expect(res.status).toBe(200)
    expect(res.body.attackerRank).toBe(1)
    expect(res.body.defenderRank).toBe(1)
  })

  it('returns defenderRank: 1 when the user has the highest defenderElo', async () => {
    const user = await UserModel.create({
      email: 'rank5@test.com', username: 'rankuser5', passwordHash: 'x', defenderElo: 1400,
    })
    await UserModel.create({
      email: 'rank6@test.com', username: 'rankuser6', passwordHash: 'x', defenderElo: 800,
    })
    const res = await request(app)
      .get('/api/stats/rank')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
    expect(res.status).toBe(200)
    expect(res.body.defenderRank).toBe(1)
  })

  it('response shape includes attackerElo and defenderElo', async () => {
    const user = await UserModel.create({
      email: 'rank7@test.com', username: 'rankuser7', passwordHash: 'x',
      attackerElo: 1050, defenderElo: 980,
    })
    const res = await request(app)
      .get('/api/stats/rank')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
    expect(res.status).toBe(200)
    expect(res.body.attackerElo).toBe(1050)
    expect(res.body.defenderElo).toBe(980)
  })

  it('returns rank: 1 for both roles when there are no other users', async () => {
    const user = await UserModel.create({
      email: 'rank8@test.com', username: 'rankuser8', passwordHash: 'x',
    })
    const res = await request(app)
      .get('/api/stats/rank')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
    expect(res.status).toBe(200)
    expect(res.body.attackerRank).toBe(1)
    expect(res.body.defenderRank).toBe(1)
  })
})
