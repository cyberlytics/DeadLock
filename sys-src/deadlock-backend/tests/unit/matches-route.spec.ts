import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import jwt from 'jsonwebtoken'
import { createApp } from '../../src/app'
import { MatchModel } from '../../src/models/Match'
import { UserModel } from '../../src/models/User'
import { INITIAL_ELO } from '../../src/services/elo'
import { rankedLobbyIds } from '../../src/services/lobby-state'

jest.setTimeout(30000)

let mongod: MongoMemoryServer
const SECRET = 'test-secret'
const { app } = createApp()

// Lobby IDs pre-registered as ranked so the route accepts is_ranked: true.
const LOBBY_A = 'test-lobby-a'
const LOBBY_B = 'test-lobby-b'
const LOBBY_C = 'test-lobby-c'

beforeAll(async () => {
  process.env.JWT_SECRET = SECRET
  mongod = await MongoMemoryServer.create()
  await mongoose.connect(mongod.getUri())
})

afterAll(async () => {
  await mongoose.disconnect()
  await mongod.stop()
})

beforeEach(() => {
  rankedLobbyIds.add(LOBBY_A)
  rankedLobbyIds.add(LOBBY_B)
  rankedLobbyIds.add(LOBBY_C)
})

afterEach(async () => {
  await MatchModel.deleteMany({})
  await UserModel.deleteMany({})
  rankedLobbyIds.clear()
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

// A ranked online match where the posting player is the attacker.
const rankedPayload = {
  ...validPayload,
  mode: 'online' as const,
  is_ranked: true,
  role: 'attacker' as const,
  lobby_id: LOBBY_A,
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

  it('returns 409 when the same player submits the same lobby match twice', async () => {
    const user = await UserModel.create({
      email: 'dup@test.com', username: 'dupuser', passwordHash: 'x',
    })
    const cookie = authCookie((user._id as mongoose.Types.ObjectId).toString())
    await request(app).post('/api/matches').set('Cookie', cookie).send(rankedPayload)
    const res2 = await request(app).post('/api/matches').set('Cookie', cookie).send(rankedPayload)
    expect(res2.status).toBe(409)
  })

  it('does not treat is_ranked as true when lobby_id is absent from rankedLobbyIds', async () => {
    const user = await UserModel.create({
      email: 'spoofed@test.com', username: 'spoofuser', passwordHash: 'x',
    })
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...rankedPayload, lobby_id: 'unknown-lobby-xyz' })

    expect(res.status).toBe(201)
    const match = await MatchModel.findOne({ userId: user._id })
    expect(match?.isRanked).toBe(false)
    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerElo).toBe(INITIAL_ELO)
  })
})

describe('POST /api/matches — ELO updates (ranked only)', () => {
  it('increases attackerElo when attacker wins a ranked match', async () => {
    const user = await UserModel.create({
      email: 'elo1@test.com', username: 'elouser1', passwordHash: 'x',
    })
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...rankedPayload, role: 'attacker', rounds_won_attacker: 2, rounds_won_defender: 1 })

    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerElo).toBeGreaterThan(INITIAL_ELO)
    // defenderElo must NOT change — the player played attacker only
    expect(updated?.defenderElo).toBe(INITIAL_ELO)
  })

  it('decreases attackerElo when the posting player (attacker) loses a ranked match', async () => {
    const user = await UserModel.create({
      email: 'elo2@test.com', username: 'elouser2', passwordHash: 'x',
    })
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...rankedPayload, role: 'attacker', rounds_won_attacker: 1, rounds_won_defender: 2, result: 'loss' })

    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerElo).toBeLessThan(INITIAL_ELO)
    expect(updated?.defenderElo).toBe(INITIAL_ELO)
  })

  it('increases defenderElo when the posting player (defender) wins a ranked match', async () => {
    const user = await UserModel.create({
      email: 'elo3@test.com', username: 'elouser3', passwordHash: 'x',
    })
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...rankedPayload, role: 'defender', rounds_won_attacker: 1, rounds_won_defender: 2, result: 'win' })

    const updated = await UserModel.findById(user._id)
    expect(updated?.defenderElo).toBeGreaterThan(INITIAL_ELO)
    // attackerElo must NOT change — the player played defender only
    expect(updated?.attackerElo).toBe(INITIAL_ELO)
  })

  it('increments only attackerMatchesPlayed when role is attacker', async () => {
    const user = await UserModel.create({
      email: 'elo4a@test.com', username: 'elouser4a', passwordHash: 'x',
    })
    const cookie = authCookie((user._id as mongoose.Types.ObjectId).toString())
    await request(app).post('/api/matches').set('Cookie', cookie)
      .send({ ...rankedPayload, lobby_id: LOBBY_A, role: 'attacker' })
    await request(app).post('/api/matches').set('Cookie', cookie)
      .send({ ...rankedPayload, lobby_id: LOBBY_B, role: 'attacker' })

    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerMatchesPlayed).toBe(2)
    expect(updated?.defenderMatchesPlayed).toBe(0)
  })

  it('increments both counters when player submits one match per role', async () => {
    const user = await UserModel.create({
      email: 'elo4b@test.com', username: 'elouser4b', passwordHash: 'x',
    })
    const cookie = authCookie((user._id as mongoose.Types.ObjectId).toString())
    await request(app).post('/api/matches').set('Cookie', cookie)
      .send({ ...rankedPayload, lobby_id: LOBBY_A, role: 'attacker' })
    await request(app).post('/api/matches').set('Cookie', cookie)
      .send({ ...rankedPayload, lobby_id: LOBBY_B, role: 'defender' })

    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerMatchesPlayed).toBe(1)
    expect(updated?.defenderMatchesPlayed).toBe(1)
  })

  it('does not update ELO for a flagged (suspicious) ranked match', async () => {
    const user = await UserModel.create({
      email: 'elo5@test.com', username: 'elouser5', passwordHash: 'x',
    })
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...rankedPayload, duration_seconds: 2 }) // triggers flagged

    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerElo).toBe(INITIAL_ELO)
    expect(updated?.defenderElo).toBe(INITIAL_ELO)
    expect(updated?.attackerMatchesPlayed).toBe(0)
    expect(updated?.defenderMatchesPlayed).toBe(0)
  })

  it('does NOT update ELO or matches played for a non-ranked (casual) match', async () => {
    const user = await UserModel.create({
      email: 'elo6@test.com', username: 'elouser6', passwordHash: 'x',
    })
    await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...validPayload, mode: 'online', rounds_won_attacker: 2, rounds_won_defender: 1 }) // no is_ranked

    const updated = await UserModel.findById(user._id)
    expect(updated?.attackerElo).toBe(INITIAL_ELO)
    expect(updated?.defenderElo).toBe(INITIAL_ELO)
    expect(updated?.attackerMatchesPlayed).toBe(0)
    expect(updated?.defenderMatchesPlayed).toBe(0)
  })
})

describe('POST /api/matches — ELO delta in response', () => {
  it('response includes eloDelta > 0 when attacker wins a ranked match', async () => {
    const user = await UserModel.create({
      email: 'delta1@test.com', username: 'deltauser1', passwordHash: 'x',
    })
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...rankedPayload, role: 'attacker', rounds_won_attacker: 2, rounds_won_defender: 1 })

    expect(res.status).toBe(201)
    expect(typeof res.body.eloDelta).toBe('number')
    expect(res.body.eloDelta).toBeGreaterThan(0)
  })

  it('response includes eloDelta < 0 when the posting attacker loses a ranked match', async () => {
    const user = await UserModel.create({
      email: 'delta2@test.com', username: 'deltauser2', passwordHash: 'x',
    })
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...rankedPayload, role: 'attacker', rounds_won_attacker: 1, rounds_won_defender: 2, result: 'loss' })

    expect(res.body.eloDelta).toBeLessThan(0)
  })

  it('response includes eloDelta > 0 when the posting defender wins a ranked match', async () => {
    const user = await UserModel.create({
      email: 'delta3@test.com', username: 'deltauser3', passwordHash: 'x',
    })
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...rankedPayload, role: 'defender', rounds_won_attacker: 1, rounds_won_defender: 2, result: 'win' })

    expect(typeof res.body.eloDelta).toBe('number')
    expect(res.body.eloDelta).toBeGreaterThan(0)
  })

  it('eloDelta is 0 for a flagged match', async () => {
    const user = await UserModel.create({
      email: 'delta4@test.com', username: 'deltauser4', passwordHash: 'x',
    })
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...rankedPayload, duration_seconds: 2 })

    expect(res.body.eloDelta).toBe(0)
  })

  it('eloDelta is 0 for a non-ranked match', async () => {
    const user = await UserModel.create({
      email: 'delta6@test.com', username: 'deltauser6', passwordHash: 'x',
    })
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send({ ...validPayload, mode: 'online', rounds_won_attacker: 2, rounds_won_defender: 1 })

    expect(res.body.eloDelta).toBe(0)
  })

  it('response still contains message: Created alongside eloDelta', async () => {
    const user = await UserModel.create({
      email: 'delta5@test.com', username: 'deltauser5', passwordHash: 'x',
    })
    const res = await request(app)
      .post('/api/matches')
      .set('Cookie', authCookie((user._id as mongoose.Types.ObjectId).toString()))
      .send(rankedPayload)

    expect(res.body.message).toBe('Created')
    expect(typeof res.body.eloDelta).toBe('number')
  })
})
