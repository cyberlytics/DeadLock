import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import jwt from 'jsonwebtoken'
import { createApp } from '../../src/app'
import { UserModel } from '../../src/models/User'
import bcrypt from 'bcrypt'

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

describe('GET /api/stats/me', () => {
  it('returns 401 without authentication', async () => {
    const res = await request(app).get('/api/stats/me')
    expect(res.status).toBe(401)
  })

  it('returns 404 when the user does not exist in the database', async () => {
    const unknownId = new mongoose.Types.ObjectId().toString()
    const res = await request(app)
      .get('/api/stats/me')
      .set('Cookie', authCookie(unknownId))
    expect(res.status).toBe(404)
  })

  it('returns 200 with user data for an authenticated existing user', async () => {
    const hash = await bcrypt.hash('pw', 10)
    const user = await UserModel.create({
      email: 'me@example.com',
      username: 'meuser',
      passwordHash: hash,
    })
    const res = await request(app)
      .get('/api/stats/me')
      .set('Cookie', authCookie(user._id.toString()))
    expect(res.status).toBe(200)
    expect(res.body.username).toBe('meuser')
    expect(res.body.email).toBe('me@example.com')
    expect(res.body.id).toBe(user._id.toString())
  })

  it('returns totpEnabled: false by default', async () => {
    const hash = await bcrypt.hash('pw', 10)
    const user = await UserModel.create({ email: 'totp@example.com', username: 'totpuser', passwordHash: hash })
    const res = await request(app).get('/api/stats/me').set('Cookie', authCookie(user._id.toString()))
    expect(res.status).toBe(200)
    expect(res.body.totpEnabled).toBe(false)
  })

  it('returns totpEnabled: true when TOTP is active', async () => {
    const hash = await bcrypt.hash('pw', 10)
    const user = await UserModel.create({
      email: 'totp2@example.com', username: 'totpuser2',
      passwordHash: hash, totpEnabled: true,
    })
    const res = await request(app).get('/api/stats/me').set('Cookie', authCookie(user._id.toString()))
    expect(res.status).toBe(200)
    expect(res.body.totpEnabled).toBe(true)
  })
})
