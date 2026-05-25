import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createApp } from '../../src/app'
import { MatchModel } from '../../src/models/Match'
import { UserModel } from '../../src/models/User'

jest.setTimeout(30000)

let mongod: MongoMemoryServer
const { app } = createApp()

beforeAll(async () => {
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

async function seedMatch(
  userId: mongoose.Types.ObjectId,
  result: 'win' | 'loss' | 'draw',
  mapId = 'map-1',
  mode: 'local' | 'online' | 'single' = 'local',
  flagged = false,
) {
  return MatchModel.create({
    userId,
    mapId,
    mode,
    roundsPlayed: 3,
    roundsWonAttacker: 2,
    roundsWonDefender: 1,
    result,
    durationSeconds: 60,
    flagged,
  })
}

describe('GET /api/leaderboard', () => {
  it('returns 200 and an empty array when there are no matches', async () => {
    const res = await request(app).get('/api/leaderboard')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('aggregates wins and totalMatches correctly', async () => {
    const user = await UserModel.create({
      email: 'a@test.com',
      username: 'alpha',
      passwordHash: 'x',
    })
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win')
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win')
    await seedMatch(user._id as mongoose.Types.ObjectId, 'loss')

    const res = await request(app).get('/api/leaderboard')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].username).toBe('alpha')
    expect(res.body[0].wins).toBe(2)
    expect(res.body[0].totalMatches).toBe(3)
  })

  it('excludes flagged matches', async () => {
    const user = await UserModel.create({
      email: 'b@test.com',
      username: 'beta',
      passwordHash: 'x',
    })
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-1', 'local', true)
    const res = await request(app).get('/api/leaderboard')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('filters by map when ?map= is provided', async () => {
    const user = await UserModel.create({
      email: 'c@test.com',
      username: 'gamma',
      passwordHash: 'x',
    })
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-A')
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-B')

    const res = await request(app).get('/api/leaderboard?map=map-A')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].totalMatches).toBe(1)
  })

  it('filters by mode when ?mode= is provided', async () => {
    const user = await UserModel.create({
      email: 'd@test.com',
      username: 'delta',
      passwordHash: 'x',
    })
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-1', 'local')
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-1', 'online')

    const res = await request(app).get('/api/leaderboard?mode=online')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].totalMatches).toBe(1)
  })

  it('supports combined map and mode filters', async () => {
    const user = await UserModel.create({
      email: 'e@test.com',
      username: 'epsilon',
      passwordHash: 'x',
    })
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-X', 'online')
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-X', 'local')

    const res = await request(app).get('/api/leaderboard?map=map-X&mode=online')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].totalMatches).toBe(1)
  })
})
