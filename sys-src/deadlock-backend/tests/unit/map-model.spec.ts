import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { MapModel } from '../../src/models/Map'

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
  await MapModel.deleteMany({})
})

describe('MapModel', () => {
  it('saves a valid map and returns it with _id', async () => {
    const map = await MapModel.create({
      title: 'Test Map',
      cols: 10,
      rows: 8,
      tiles: Array(80).fill(0),
    })
    expect(map._id).toBeDefined()
    expect(map.title).toBe('Test Map')
    expect(map.cols).toBe(10)
    expect(map.rows).toBe(8)
    expect(map.tiles).toHaveLength(80)
  })

  it('sets createdAt automatically', async () => {
    const map = await MapModel.create({ title: 'X', cols: 1, rows: 1, tiles: [0] })
    expect(map.createdAt).toBeInstanceOf(Date)
  })

  it('allows creatorId to be omitted (anonymous map)', async () => {
    const map = await MapModel.create({ title: 'Anon', cols: 1, rows: 1, tiles: [0] })
    expect(map.creatorId).toBeUndefined()
  })

  it('accepts a valid creatorId ObjectId', async () => {
    const ownerId = new mongoose.Types.ObjectId()
    const map = await MapModel.create({
      title: 'Owned',
      cols: 1,
      rows: 1,
      tiles: [0],
      creatorId: ownerId,
    })
    expect(map.creatorId?.toString()).toBe(ownerId.toString())
  })

  it('rejects a map without title', async () => {
    await expect(MapModel.create({ cols: 1, rows: 1, tiles: [0] })).rejects.toThrow()
  })

  it('rejects a map with title longer than 100 characters', async () => {
    await expect(
      MapModel.create({ title: 'A'.repeat(101), cols: 1, rows: 1, tiles: [0] }),
    ).rejects.toThrow()
  })

  it('rejects a map without cols', async () => {
    await expect(MapModel.create({ title: 'T', rows: 1, tiles: [0] })).rejects.toThrow()
  })

  it('rejects a map without rows', async () => {
    await expect(MapModel.create({ title: 'T', cols: 1, tiles: [0] })).rejects.toThrow()
  })

  it('rejects a map without tiles', async () => {
    await expect(MapModel.create({ title: 'T', cols: 1, rows: 1 })).rejects.toThrow()
  })

  it('finds a map by id after saving', async () => {
    const saved = await MapModel.create({ title: 'Find me', cols: 2, rows: 2, tiles: [0, 0, 0, 0] })
    const found = await MapModel.findById(saved._id)
    expect(found).not.toBeNull()
    expect(found?.title).toBe('Find me')
  })

  it('returns null for unknown id', async () => {
    const found = await MapModel.findById(new mongoose.Types.ObjectId())
    expect(found).toBeNull()
  })
})
