import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { authenticator } from 'otplib'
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

function joinCookies(raw: unknown): string {
  if (Array.isArray(raw)) return raw.join(';')
  if (typeof raw === 'string') return raw
  return ''
}

async function registerAndLogin(
  username = 'totpuser',
  email = 'totp@example.com',
  password = 'secret123',
) {
  await request(app).post('/api/auth/register').send({ email, username, password })
  const res = await request(app).post('/api/auth/login').send({ usernameOrEmail: username, password })
  const cookie = joinCookies(res.headers['set-cookie'])
  return { cookie, userId: res.body.id as string }
}

describe('POST /api/auth/totp/setup', () => {
  it('returns 401 without authentication', async () => {
    const res = await request(app).post('/api/auth/totp/setup')
    expect(res.status).toBe(401)
  })

  it('returns 200 with a secret and otpauthUrl when authenticated', async () => {
    const { cookie } = await registerAndLogin()
    const res = await request(app).post('/api/auth/totp/setup').set('Cookie', cookie)
    expect(res.status).toBe(200)
    expect(typeof res.body.secret).toBe('string')
    expect(res.body.secret.length).toBeGreaterThan(0)
    expect(typeof res.body.otpauthUrl).toBe('string')
    expect(res.body.otpauthUrl).toContain('otpauth://totp/')
  })

  it('stores the totpSecret on the user without enabling TOTP yet', async () => {
    const { cookie, userId } = await registerAndLogin()
    await request(app).post('/api/auth/totp/setup').set('Cookie', cookie)
    const user = await UserModel.findById(userId)
    expect(user?.totpSecret).toBeTruthy()
    expect(user?.totpEnabled).toBe(false)
  })
})

describe('POST /api/auth/totp/verify', () => {
  it('returns 401 without authentication', async () => {
    const res = await request(app).post('/api/auth/totp/verify').send({ totpCode: '123456' })
    expect(res.status).toBe(401)
  })

  it('returns 400 when no TOTP secret has been set up yet', async () => {
    const { cookie } = await registerAndLogin()
    const res = await request(app)
      .post('/api/auth/totp/verify')
      .set('Cookie', cookie)
      .send({ totpCode: '123456' })
    expect(res.status).toBe(400)
  })

  it('returns 400 for an invalid TOTP code', async () => {
    const { cookie } = await registerAndLogin()
    await request(app).post('/api/auth/totp/setup').set('Cookie', cookie)
    const res = await request(app)
      .post('/api/auth/totp/verify')
      .set('Cookie', cookie)
      .send({ totpCode: '000000' })
    expect(res.status).toBe(400)
  })

  it('returns 200 and enables TOTP for a valid code', async () => {
    const { cookie, userId } = await registerAndLogin()
    await request(app).post('/api/auth/totp/setup').set('Cookie', cookie)
    const user = await UserModel.findById(userId)
    const validCode = authenticator.generate(user!.totpSecret!)
    const res = await request(app)
      .post('/api/auth/totp/verify')
      .set('Cookie', cookie)
      .send({ totpCode: validCode })
    expect(res.status).toBe(200)
    const updated = await UserModel.findById(userId)
    expect(updated?.totpEnabled).toBe(true)
  })
})

describe('POST /api/auth/login — TOTP required', () => {
  async function setupUserWithTotp() {
    const { cookie, userId } = await registerAndLogin()
    await request(app).post('/api/auth/totp/setup').set('Cookie', cookie)
    const user = await UserModel.findById(userId)
    const validCode = authenticator.generate(user!.totpSecret!)
    await request(app).post('/api/auth/totp/verify').set('Cookie', cookie).send({ totpCode: validCode })
    return { userId, secret: user!.totpSecret! }
  }

  it('returns requiresTotp: true and sets pendingToken cookie when TOTP is enabled', async () => {
    await setupUserWithTotp()
    const res = await request(app)
      .post('/api/auth/login')
      .send({ usernameOrEmail: 'totpuser', password: 'secret123' })
    expect(res.status).toBe(200)
    expect(res.body.requiresTotp).toBe(true)
    const cookies = joinCookies(res.headers['set-cookie'])
    expect(cookies).toContain('pendingToken=')
  })

  it('does not set a real JWT cookie when TOTP step is pending', async () => {
    await setupUserWithTotp()
    const res = await request(app)
      .post('/api/auth/login')
      .send({ usernameOrEmail: 'totpuser', password: 'secret123' })
    const rawCookies = res.headers['set-cookie']
    const cookieArr = Array.isArray(rawCookies) ? rawCookies : [rawCookies ?? '']
    const hasRealToken = cookieArr.some(c => c.startsWith('token=') && !c.startsWith('token=;'))
    expect(hasRealToken).toBe(false)
  })
})

describe('POST /api/auth/totp/login', () => {
  async function setupAndGetPending() {
    const { cookie, userId } = await registerAndLogin()
    await request(app).post('/api/auth/totp/setup').set('Cookie', cookie)
    const user = await UserModel.findById(userId)
    const secret = user!.totpSecret!
    const verifyCode = authenticator.generate(secret)
    await request(app).post('/api/auth/totp/verify').set('Cookie', cookie).send({ totpCode: verifyCode })
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ usernameOrEmail: 'totpuser', password: 'secret123' })
    const pendingCookie = joinCookies(loginRes.headers['set-cookie'])
    return { pendingCookie, secret }
  }

  it('returns 401 without a pendingToken cookie', async () => {
    const res = await request(app).post('/api/auth/totp/login').send({ totpCode: '123456' })
    expect(res.status).toBe(401)
  })

  it('returns 401 for an invalid TOTP code', async () => {
    const { pendingCookie } = await setupAndGetPending()
    const res = await request(app)
      .post('/api/auth/totp/login')
      .set('Cookie', pendingCookie)
      .send({ totpCode: '000000' })
    expect(res.status).toBe(401)
  })

  it('returns 200 and sets the JWT cookie for a valid TOTP code', async () => {
    const { pendingCookie, secret } = await setupAndGetPending()
    const validCode = authenticator.generate(secret)
    const res = await request(app)
      .post('/api/auth/totp/login')
      .set('Cookie', pendingCookie)
      .send({ totpCode: validCode })
    expect(res.status).toBe(200)
    expect(res.body.username).toBe('totpuser')
    const cookies = joinCookies(res.headers['set-cookie'])
    expect(cookies).toContain('token=')
    expect(cookies).toContain('HttpOnly')
  })
})
