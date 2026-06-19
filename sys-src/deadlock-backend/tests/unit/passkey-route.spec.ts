import { describe, it, expect, beforeAll, afterAll, afterEach } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createApp } from '../../src/app'
import { UserModel } from '../../src/models/User'
import { PasskeyCredentialModel } from '../../src/models/PasskeyCredential'

jest.mock('@simplewebauthn/server', () => {
  const actual = jest.requireActual('@simplewebauthn/server') as object
  return {
    ...actual,
    verifyRegistrationResponse: jest.fn(),
    verifyAuthenticationResponse: jest.fn(),
  }
})

import {
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server'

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
  await PasskeyCredentialModel.deleteMany({})
})

async function registerAndLogin(username = 'passkeyuser', email = 'passkey@example.com', password = 'secret123') {
  await request(app).post('/api/auth/register').send({ email, username, password })
  const res = await request(app).post('/api/auth/login').send({ usernameOrEmail: username, password })
  const raw = res.headers['set-cookie']
  const cookie = Array.isArray(raw) ? raw.join(';') : (raw ?? '')
  return { cookie, userId: res.body.id as string }
}

describe('POST /api/auth/passkey/register/begin', () => {
  it('returns 401 without authentication', async () => {
    const res = await request(app).post('/api/auth/passkey/register/begin')
    expect(res.status).toBe(401)
  })

  it('returns 200 with registration options for an authenticated user', async () => {
    const { cookie } = await registerAndLogin()
    const res = await request(app).post('/api/auth/passkey/register/begin').set('Cookie', cookie)
    expect(res.status).toBe(200)
    expect(res.body.challenge).toBeTruthy()
    expect(res.body.rp?.name).toBe('DeadLock')
    expect(res.body.user?.name).toBe('passkeyuser')
  })

  it('stores the challenge on the user', async () => {
    const { cookie, userId } = await registerAndLogin()
    await request(app).post('/api/auth/passkey/register/begin').set('Cookie', cookie)
    const user = await UserModel.findById(userId)
    expect(user?.currentChallenge).toBeTruthy()
  })
})

describe('GET /api/auth/passkey/credentials', () => {
  it('returns 401 without authentication', async () => {
    const res = await request(app).get('/api/auth/passkey/credentials')
    expect(res.status).toBe(401)
  })

  it('returns empty array when user has no passkeys', async () => {
    const { cookie } = await registerAndLogin()
    const res = await request(app).get('/api/auth/passkey/credentials').set('Cookie', cookie)
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('returns passkey list with id, name, createdAt when passkeys exist', async () => {
    const { cookie, userId } = await registerAndLogin()
    await PasskeyCredentialModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      credentialID: 'cred-abc',
      credentialPublicKey: Buffer.from('fake-key'),
      counter: 0,
      name: 'MacBook Touch ID',
    })
    const res = await request(app).get('/api/auth/passkey/credentials').set('Cookie', cookie)
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].name).toBe('MacBook Touch ID')
    expect(res.body[0].id).toBeTruthy()
    expect(res.body[0].createdAt).toBeTruthy()
    expect(res.body[0].credentialPublicKey).toBeUndefined()
  })
})

describe('POST /api/auth/passkey/login/begin', () => {
  it('returns 401 for an unknown user', async () => {
    const res = await request(app)
      .post('/api/auth/passkey/login/begin')
      .send({ usernameOrEmail: 'nobody' })
    expect(res.status).toBe(401)
  })

  it('returns 200 with authentication options for a known user', async () => {
    await registerAndLogin()
    const res = await request(app)
      .post('/api/auth/passkey/login/begin')
      .send({ usernameOrEmail: 'passkeyuser' })
    expect(res.status).toBe(200)
    expect(res.body.challenge).toBeTruthy()
    expect(Array.isArray(res.body.allowCredentials)).toBe(true)
  })

  it('stores the challenge on the user', async () => {
    const { userId } = await registerAndLogin()
    await request(app)
      .post('/api/auth/passkey/login/begin')
      .send({ usernameOrEmail: 'passkeyuser' })
    const user = await UserModel.findById(userId)
    expect(user?.currentChallenge).toBeTruthy()
  })

  it('includes registered passkey IDs in allowCredentials', async () => {
    const { cookie, userId } = await registerAndLogin()
    await PasskeyCredentialModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      credentialID: 'test-credential-id',
      credentialPublicKey: Buffer.from('fake-key'),
      counter: 0,
      name: 'Test Passkey',
    })
    const res = await request(app)
      .post('/api/auth/passkey/login/begin')
      .send({ usernameOrEmail: 'passkeyuser' })
    expect(res.status).toBe(200)
    const ids = (res.body.allowCredentials as { id: string }[]).map(c => c.id)
    expect(ids).toContain('test-credential-id')
    void cookie
  })
})

describe('Integration: Passkey Register → Login Flow', () => {
  const mockCredentialId = 'integration-cred-id'
  const mockPublicKey = new Uint8Array([1, 2, 3, 4])

  it('register/complete saves credential and login/complete issues JWT', async () => {
    const { cookie, userId } = await registerAndLogin()

    // begin registration to get a challenge stored
    await request(app).post('/api/auth/passkey/register/begin').set('Cookie', cookie)

    // mock successful registration verification
    ;(verifyRegistrationResponse as jest.Mock).mockResolvedValueOnce({
      verified: true,
      registrationInfo: {
        credential: {
          id: mockCredentialId,
          publicKey: mockPublicKey,
          counter: 0,
        },
      },
    })

    const completeRegRes = await request(app)
      .post('/api/auth/passkey/register/complete')
      .set('Cookie', cookie)
      .send({ id: mockCredentialId, name: 'Test Key', response: { transports: [] } })

    expect(completeRegRes.status).toBe(200)

    const saved = await PasskeyCredentialModel.findOne({ credentialID: mockCredentialId })
    expect(saved).toBeTruthy()
    expect(saved?.userId.toString()).toBe(userId)

    const challengeCleared = await UserModel.findById(userId)
    expect(challengeCleared?.currentChallenge).toBeUndefined()
  })

  it('login/complete verifies assertion, updates counter and issues JWT cookie', async () => {
    const { userId } = await registerAndLogin()

    await PasskeyCredentialModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      credentialID: mockCredentialId,
      credentialPublicKey: Buffer.from(mockPublicKey),
      counter: 0,
      name: 'Test Key',
    })

    // begin login to store challenge
    await request(app)
      .post('/api/auth/passkey/login/begin')
      .send({ usernameOrEmail: 'passkeyuser' })

    // mock successful authentication verification
    ;(verifyAuthenticationResponse as jest.Mock).mockResolvedValueOnce({
      verified: true,
      authenticationInfo: { newCounter: 1 },
    })

    const completeLoginRes = await request(app)
      .post('/api/auth/passkey/login/complete')
      .send({ id: mockCredentialId, usernameOrEmail: 'passkeyuser', response: {} })

    expect(completeLoginRes.status).toBe(200)
    expect(completeLoginRes.body.username).toBe('passkeyuser')

    const raw = completeLoginRes.headers['set-cookie']
    const cookieStr = Array.isArray(raw) ? raw.join(';') : (raw ?? '')
    expect(cookieStr).toContain('token=')
    expect(cookieStr).toContain('HttpOnly')

    const updated = await PasskeyCredentialModel.findOne({ credentialID: mockCredentialId })
    expect(updated?.counter).toBe(1)
  })

  it('login/complete returns 401 when verification fails', async () => {
    const { userId } = await registerAndLogin()

    await PasskeyCredentialModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      credentialID: mockCredentialId,
      credentialPublicKey: Buffer.from(mockPublicKey),
      counter: 0,
      name: 'Test Key',
    })

    await request(app)
      .post('/api/auth/passkey/login/begin')
      .send({ usernameOrEmail: 'passkeyuser' })

    ;(verifyAuthenticationResponse as jest.Mock).mockResolvedValueOnce({
      verified: false,
    })

    const res = await request(app)
      .post('/api/auth/passkey/login/complete')
      .send({ id: mockCredentialId, usernameOrEmail: 'passkeyuser', response: {} })

    expect(res.status).toBe(401)
  })
})

describe('POST /api/auth/passkey/register-new/begin', () => {
  it('returns 400 when email or username is missing', async () => {
    const res = await request(app).post('/api/auth/passkey/register-new/begin').send({})
    expect(res.status).toBe(400)
  })

  it('returns 200 with registration options for valid email and username', async () => {
    const res = await request(app)
      .post('/api/auth/passkey/register-new/begin')
      .send({ email: 'newuser@example.com', username: 'newuser' })
    expect(res.status).toBe(200)
    expect(res.body.challenge).toBeTruthy()
    expect(res.body.rp?.name).toBe('DeadLock')
    expect(res.body.user?.name).toBe('newuser')
  })

  it('returns 409 when email already exists', async () => {
    await registerAndLogin('existinguser', 'existing@example.com')
    const res = await request(app)
      .post('/api/auth/passkey/register-new/begin')
      .send({ email: 'existing@example.com', username: 'newuser2' })
    expect(res.status).toBe(409)
  })

  it('returns 409 when username already exists', async () => {
    await registerAndLogin('passkeyuser', 'passkey@example.com')
    const res = await request(app)
      .post('/api/auth/passkey/register-new/begin')
      .send({ email: 'other@example.com', username: 'passkeyuser' })
    expect(res.status).toBe(409)
  })

  it('returns 400 for invalid email format', async () => {
    const res = await request(app)
      .post('/api/auth/passkey/register-new/begin')
      .send({ email: 'not-an-email', username: 'validuser' })
    expect(res.status).toBe(400)
  })
})

describe('POST /api/auth/passkey/register-new/complete', () => {
  it('returns 400 when no pending registration exists for the email', async () => {
    const res = await request(app)
      .post('/api/auth/passkey/register-new/complete')
      .send({ id: 'cred-id', email: 'nobody@example.com', response: { transports: [] } })
    expect(res.status).toBe(400)
  })

  it('creates user, saves credential and issues JWT cookie on success', async () => {
    await request(app)
      .post('/api/auth/passkey/register-new/begin')
      .send({ email: 'newpasskey@example.com', username: 'newpasskeyuser' })

    ;(verifyRegistrationResponse as jest.Mock).mockResolvedValueOnce({
      verified: true,
      registrationInfo: {
        credential: {
          id: 'new-cred-id',
          publicKey: new Uint8Array([1, 2, 3]),
          counter: 0,
        },
      },
    })

    const res = await request(app)
      .post('/api/auth/passkey/register-new/complete')
      .send({ id: 'new-cred-id', email: 'newpasskey@example.com', response: { transports: [] } })

    expect(res.status).toBe(200)
    expect(res.body.username).toBe('newpasskeyuser')
    const raw = res.headers['set-cookie']
    const cookieStr = Array.isArray(raw) ? raw.join(';') : (raw ?? '')
    expect(cookieStr).toContain('token=')
    expect(cookieStr).toContain('HttpOnly')
  })

  it('returns 400 when verification fails', async () => {
    await request(app)
      .post('/api/auth/passkey/register-new/begin')
      .send({ email: 'failuser@example.com', username: 'failuser' })

    ;(verifyRegistrationResponse as jest.Mock).mockResolvedValueOnce({
      verified: false,
    })

    const res = await request(app)
      .post('/api/auth/passkey/register-new/complete')
      .send({ id: 'bad-cred', email: 'failuser@example.com', response: { transports: [] } })

    expect(res.status).toBe(400)
  })
})
