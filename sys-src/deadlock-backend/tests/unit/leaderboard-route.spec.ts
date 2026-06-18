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
  roundsWonAttacker = 2,
  roundsWonDefender = 1,
) {
  return MatchModel.create({
    userId,
    mapId,
    mode,
    roundsPlayed: 3,
    roundsWonAttacker,
    roundsWonDefender,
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

describe('GET /api/leaderboard?role=attacker', () => {
  it('returns 200 and an empty array when there are no matches', async () => {
    const res = await request(app).get('/api/leaderboard?role=attacker')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('counts a match as an attacker win when roundsWonAttacker > roundsWonDefender', async () => {
    const user = await UserModel.create({
      email: 'att1@test.com',
      username: 'attacker1',
      passwordHash: 'x',
    })
    // 2 attacker wins, 1 defender win — attacker dominates
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-1', 'local', false, 2, 1)
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-1', 'local', false, 2, 1)

    const res = await request(app).get('/api/leaderboard?role=attacker')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].username).toBe('attacker1')
    expect(res.body[0].wins).toBe(2)
    expect(res.body[0].totalMatches).toBe(2)
  })

  it('does not count a match as an attacker win when defender dominates', async () => {
    const user = await UserModel.create({
      email: 'att2@test.com',
      username: 'attacker2',
      passwordHash: 'x',
    })
    // defender dominates — attacker wins = 0
    await seedMatch(user._id as mongoose.Types.ObjectId, 'loss', 'map-1', 'local', false, 1, 2)

    const res = await request(app).get('/api/leaderboard?role=attacker')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].wins).toBe(0)
  })

  it('includes elo field from the user record', async () => {
    const user = await UserModel.create({
      email: 'att3@test.com',
      username: 'attacker3',
      passwordHash: 'x',
      attackerElo: 1120,
    })
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win')

    const res = await request(app).get('/api/leaderboard?role=attacker')
    expect(res.status).toBe(200)
    expect(res.body[0].elo).toBe(1120)
  })

  it('excludes flagged matches', async () => {
    const user = await UserModel.create({
      email: 'att4@test.com',
      username: 'attacker4',
      passwordHash: 'x',
    })
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-1', 'local', true)

    const res = await request(app).get('/api/leaderboard?role=attacker')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('includes a bayesian winRate field', async () => {
    const user = await UserModel.create({
      email: 'att5@test.com',
      username: 'attacker5',
      passwordHash: 'x',
    })
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-1', 'local', false, 2, 1)

    const res = await request(app).get('/api/leaderboard?role=attacker')
    expect(res.status).toBe(200)
    expect(res.body[0].winRate).toBeGreaterThan(0)
    expect(res.body[0].winRate).toBeLessThan(1)
  })
})

describe('GET /api/leaderboard?role=defender', () => {
  it('returns 200 and an empty array when there are no matches', async () => {
    const res = await request(app).get('/api/leaderboard?role=defender')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('counts a match as a defender win when roundsWonDefender > roundsWonAttacker', async () => {
    const user = await UserModel.create({
      email: 'def1@test.com',
      username: 'defender1',
      passwordHash: 'x',
    })
    // defender dominates
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-1', 'local', false, 1, 2)
    await seedMatch(user._id as mongoose.Types.ObjectId, 'win', 'map-1', 'local', false, 1, 2)

    const res = await request(app).get('/api/leaderboard?role=defender')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].username).toBe('defender1')
    expect(res.body[0].wins).toBe(2)
  })

  it('includes elo field from defenderElo on the user record', async () => {
    const user = await UserModel.create({
      email: 'def2@test.com',
      username: 'defender2',
      passwordHash: 'x',
      defenderElo: 950,
    })
    await seedMatch(user._id as mongoose.Types.ObjectId, 'loss', 'map-1', 'local', false, 1, 2)

    const res = await request(app).get('/api/leaderboard?role=defender')
    expect(res.status).toBe(200)
    expect(res.body[0].elo).toBe(950)
  })

  it('sorts by defender ELO descending', async () => {
    const high = await UserModel.create({
      email: 'def3@test.com', username: 'highdef', passwordHash: 'x', defenderElo: 1200,
    })
    const low = await UserModel.create({
      email: 'def4@test.com', username: 'lowdef', passwordHash: 'x', defenderElo: 900,
    })
    await seedMatch(high._id as mongoose.Types.ObjectId, 'win', 'map-1', 'local', false, 1, 2)
    await seedMatch(low._id as mongoose.Types.ObjectId, 'win', 'map-1', 'local', false, 1, 2)

    const res = await request(app).get('/api/leaderboard?role=defender')
    expect(res.status).toBe(200)
    expect(res.body[0].username).toBe('highdef')
    expect(res.body[1].username).toBe('lowdef')
  })
})
