import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createApp } from '../../src/app'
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
  await UserModel.deleteMany({})
})

describe('POST /api/auth/register', () => {
  it('returns 201 for valid registration data', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'user@example.com',
      username: 'testuser',
      password: 'secret123',
    })
    expect(res.status).toBe(201)
    expect(res.body.message).toBeDefined()
  })

  it('returns 400 for invalid email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'not-an-email',
      username: 'testuser',
      password: 'secret123',
    })
    expect(res.status).toBe(400)
  })

  it('returns 400 for username shorter than 3 characters', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'user@example.com',
      username: 'ab',
      password: 'secret123',
    })
    expect(res.status).toBe(400)
  })

  it('returns 400 when password is missing', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'user@example.com',
      username: 'testuser',
    })
    expect(res.status).toBe(400)
  })

  it('returns 409 when email is already registered', async () => {
    await request(app).post('/api/auth/register').send({
      email: 'dup@example.com',
      username: 'userOne',
      password: 'secret123',
    })
    const res = await request(app).post('/api/auth/register').send({
      email: 'dup@example.com',
      username: 'userTwo',
      password: 'secret123',
    })
    expect(res.status).toBe(409)
  })

  it('returns 409 when username is already taken', async () => {
    await request(app).post('/api/auth/register').send({
      email: 'one@example.com',
      username: 'dupeuser',
      password: 'secret123',
    })
    const res = await request(app).post('/api/auth/register').send({
      email: 'two@example.com',
      username: 'dupeuser',
      password: 'secret123',
    })
    expect(res.status).toBe(409)
  })
})

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/register').send({
      email: 'login@example.com',
      username: 'loginuser',
      password: 'correct-password',
    })
  })

  it('returns 200 and sets an httpOnly cookie for valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'loginuser',
      password: 'correct-password',
    })
    expect(res.status).toBe(200)
    expect(res.body.username).toBe('loginuser')
    const cookie = res.headers['set-cookie'] as string[] | string | undefined
    expect(cookie).toBeDefined()
    const cookieStr = Array.isArray(cookie) ? cookie.join(';') : (cookie ?? '')
    expect(cookieStr).toContain('token=')
    expect(cookieStr).toContain('HttpOnly')
  })

  it('returns 401 for wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'loginuser',
      password: 'wrong-password',
    })
    expect(res.status).toBe(401)
  })

  it('returns 401 for unknown username', async () => {
    const res = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'nobody',
      password: 'any-password',
    })
    expect(res.status).toBe(401)
  })

  it('also accepts email as login identifier', async () => {
    const res = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'login@example.com',
      password: 'correct-password',
    })
    expect(res.status).toBe(200)
  })
})

describe('Integration: Register → Login → Token-Flow', () => {
  it('register, then login returns a valid JWT cookie that grants access to a protected route', async () => {
    await request(app).post('/api/auth/register').send({
      email: 'flow@example.com',
      username: 'flowuser',
      password: 'securepass',
    })

    const loginRes = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'flowuser',
      password: 'securepass',
    })
    expect(loginRes.status).toBe(200)

    const raw = loginRes.headers['set-cookie']
    const cookie = Array.isArray(raw) ? raw.join(';') : (raw ?? '')
    expect(cookie).toContain('token=')
    expect(cookie).toContain('HttpOnly')

    const meRes = await request(app).get('/api/stats/me').set('Cookie', cookie)
    expect(meRes.status).toBe(200)
    expect(meRes.body.username).toBe('flowuser')
    expect(meRes.body.email).toBe('flow@example.com')
  })

  it('logout clears the cookie so requests without a cookie are unauthorized', async () => {
    const logoutRes = await request(app).post('/api/auth/logout')
    expect(logoutRes.status).toBe(200)

    const meRes = await request(app).get('/api/stats/me')
    expect(meRes.status).toBe(401)
  })
})

describe('POST /api/auth/logout', () => {
  it('returns 200 and clears the token cookie', async () => {
    const res = await request(app).post('/api/auth/logout')
    expect(res.status).toBe(200)
    const cookie = res.headers['set-cookie'] as string[] | string | undefined
    const cookieStr = Array.isArray(cookie) ? cookie.join(';') : (cookie ?? '')
    expect(cookieStr).toContain('token=;')
  })
})
