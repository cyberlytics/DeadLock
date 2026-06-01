import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import jwt from 'jsonwebtoken'
import { createApp } from '../../src/app'
import { MapModel } from '../../src/models/Map'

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
  await MapModel.deleteMany({})
})

function authCookie(userId: string): string {
  const token = jwt.sign({ userId }, SECRET, { expiresIn: '1h' })
  return `token=${token}`
}

describe('POST /api/maps', () => {
  it('returns 401 without authentication', async () => {
    const res = await request(app)
      .post('/api/maps')
      .send({ title: 'T', cols: 5, rows: 5, tiles: Array(25).fill(0) })
    expect(res.status).toBe(401)
  })

  it('creates a map and returns 201 with the saved document', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .post('/api/maps')
      .set('Cookie', authCookie(userId))
      .send({ title: 'My Map', cols: 5, rows: 5, tiles: Array(25).fill(0) })
    expect(res.status).toBe(201)
    expect(res.body.title).toBe('My Map')
    expect(res.body._id).toBeDefined()
    expect(res.body.cols).toBe(5)
    expect(res.body.rows).toBe(5)
  })

  it('stores the creatorId from the JWT', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .post('/api/maps')
      .set('Cookie', authCookie(userId))
      .send({ title: 'Owned Map', cols: 2, rows: 2, tiles: Array(4).fill(0) })
    expect(res.status).toBe(201)
    expect(res.body.creatorId).toBe(userId)
  })

  it('returns 400 when title is missing', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .post('/api/maps')
      .set('Cookie', authCookie(userId))
      .send({ cols: 5, rows: 5, tiles: Array(25).fill(0) })
    expect(res.status).toBe(400)
  })

  it('returns 400 when tiles length does not match cols * rows', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .post('/api/maps')
      .set('Cookie', authCookie(userId))
      .send({ title: 'T', cols: 5, rows: 5, tiles: Array(10).fill(0) })
    expect(res.status).toBe(400)
  })

  it('returns 400 when title exceeds 100 characters', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .post('/api/maps')
      .set('Cookie', authCookie(userId))
      .send({ title: 'A'.repeat(101), cols: 5, rows: 5, tiles: Array(25).fill(0) })
    expect(res.status).toBe(400)
  })

  it('returns 400 when cols or rows are missing', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .post('/api/maps')
      .set('Cookie', authCookie(userId))
      .send({ title: 'T', tiles: [0] })
    expect(res.status).toBe(400)
  })
})

describe('GET /api/maps', () => {
  it('returns 200 and an empty array when no maps exist', async () => {
    const res = await request(app).get('/api/maps')
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('returns all saved maps ordered by newest first', async () => {
    // Explicit timestamps prevent same-millisecond createdAt making the sort non-deterministic
    await MapModel.create({ title: 'Map A', cols: 2, rows: 2, tiles: [0, 0, 0, 0], createdAt: new Date(1000) })
    await MapModel.create({ title: 'Map B', cols: 2, rows: 2, tiles: [0, 0, 0, 0], createdAt: new Date(2000) })
    const res = await request(app).get('/api/maps')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(2)
    expect(res.body[0].title).toBe('Map B')
  })

  it('does not require authentication', async () => {
    const res = await request(app).get('/api/maps')
    expect(res.status).toBe(200)
  })
})

describe('DELETE /api/maps/:id', () => {
  it('returns 401 without authentication', async () => {
    const map = await MapModel.create({ title: 'T', cols: 2, rows: 2, tiles: [0,0,0,0] })
    const res = await request(app).delete(`/api/maps/${map._id.toString()}`)
    expect(res.status).toBe(401)
  })

  it('returns 204 and deletes the map when the creator requests deletion', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const map = await MapModel.create({ title: 'Mine', cols: 2, rows: 2, tiles: [0,0,0,0], creatorId: new mongoose.Types.ObjectId(userId) })
    const res = await request(app)
      .delete(`/api/maps/${map._id.toString()}`)
      .set('Cookie', authCookie(userId))
    expect(res.status).toBe(204)
    expect(await MapModel.findById(map._id)).toBeNull()
  })

  it('returns 403 when a different user tries to delete the map', async () => {
    const creatorId = new mongoose.Types.ObjectId().toString()
    const otherId   = new mongoose.Types.ObjectId().toString()
    const map = await MapModel.create({ title: 'Theirs', cols: 2, rows: 2, tiles: [0,0,0,0], creatorId: new mongoose.Types.ObjectId(creatorId) })
    const res = await request(app)
      .delete(`/api/maps/${map._id.toString()}`)
      .set('Cookie', authCookie(otherId))
    expect(res.status).toBe(403)
    expect(await MapModel.findById(map._id)).not.toBeNull()
  })

  it('returns 404 when the map does not exist', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const fakeId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .delete(`/api/maps/${fakeId}`)
      .set('Cookie', authCookie(userId))
    expect(res.status).toBe(404)
  })

  it('returns 400 when the id is not a valid ObjectId', async () => {
    const userId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .delete('/api/maps/not-an-id')
      .set('Cookie', authCookie(userId))
    expect(res.status).toBe(400)
  })
})

describe('GET /api/maps/:id', () => {
  it('returns 200 and the map when it exists', async () => {
    const map = await MapModel.create({
      title: 'Specific',
      cols: 2,
      rows: 2,
      tiles: [0, 0, 0, 0],
    })
    const res = await request(app).get(`/api/maps/${map._id.toString()}`)
    expect(res.status).toBe(200)
    expect(res.body.title).toBe('Specific')
    expect(res.body.cols).toBe(2)
    expect(res.body.rows).toBe(2)
    expect(res.body.tiles).toHaveLength(4)
  })

  it('returns 404 when the map does not exist', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString()
    const res = await request(app).get(`/api/maps/${fakeId}`)
    expect(res.status).toBe(404)
  })

  it('returns 400 when the id is not a valid ObjectId', async () => {
    const res = await request(app).get('/api/maps/not-an-id')
    expect(res.status).toBe(400)
  })

  it('does not require authentication', async () => {
    const map = await MapModel.create({ title: 'Public', cols: 1, rows: 1, tiles: [0] })
    const res = await request(app).get(`/api/maps/${map._id.toString()}`)
    expect(res.status).toBe(200)
  })
})
