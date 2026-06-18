import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { UserModel } from '../../src/models/User'
import { INITIAL_ELO } from '../../src/services/elo'

jest.setTimeout(30000)

let mongod: MongoMemoryServer

beforeAll(async () => {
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

const validUser = {
  email: 'test@example.com',
  username: 'testuser',
  passwordHash: 'hashed',
}

describe('UserModel — ELO fields', () => {
  it('defaults attackerElo to INITIAL_ELO (1000)', async () => {
    const user = await UserModel.create(validUser)
    expect(user.attackerElo).toBe(INITIAL_ELO)
  })

  it('defaults defenderElo to INITIAL_ELO (1000)', async () => {
    const user = await UserModel.create(validUser)
    expect(user.defenderElo).toBe(INITIAL_ELO)
  })

  it('defaults attackerMatchesPlayed to 0', async () => {
    const user = await UserModel.create(validUser)
    expect(user.attackerMatchesPlayed).toBe(0)
  })

  it('defaults defenderMatchesPlayed to 0', async () => {
    const user = await UserModel.create(validUser)
    expect(user.defenderMatchesPlayed).toBe(0)
  })

  it('persists a custom attackerElo', async () => {
    const user = await UserModel.create({ ...validUser, attackerElo: 1250 })
    const found = await UserModel.findById(user._id)
    expect(found?.attackerElo).toBe(1250)
  })

  it('persists a custom defenderElo', async () => {
    const user = await UserModel.create({ ...validUser, defenderElo: 870 })
    const found = await UserModel.findById(user._id)
    expect(found?.defenderElo).toBe(870)
  })

  it('increments attackerMatchesPlayed via $inc', async () => {
    const user = await UserModel.create(validUser)
    await UserModel.findByIdAndUpdate(user._id, { $inc: { attackerMatchesPlayed: 1 } })
    const found = await UserModel.findById(user._id)
    expect(found?.attackerMatchesPlayed).toBe(1)
  })

  it('increments defenderMatchesPlayed via $inc', async () => {
    const user = await UserModel.create(validUser)
    await UserModel.findByIdAndUpdate(user._id, { $inc: { defenderMatchesPlayed: 3 } })
    const found = await UserModel.findById(user._id)
    expect(found?.defenderMatchesPlayed).toBe(3)
  })
})
