import { Router } from 'express'
import { randomBytes } from 'crypto'
import jwt from 'jsonwebtoken'
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server'
import type {
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from '@simplewebauthn/server'
import { UserModel } from '../models/User'
import { PasskeyCredentialModel } from '../models/PasskeyCredential'
import { requireAuth, type AuthRequest } from '../middleware/auth'
import { getJwtSecret } from '../utils/jwt-secret'

const router = Router()

const RP_NAME = 'DeadLock'
const rpID = () => process.env.RP_ID ?? 'localhost'
const origin = () => process.env.FRONTEND_URL ?? 'http://localhost:5173'
const IS_PROD = process.env.NODE_ENV === 'production'
const PASSKEY_REGISTRATION_TTL_MS = 10 * 60 * 1000

router.get('/credentials', requireAuth, async (req: AuthRequest, res) => {
  try {
    const credentials = await PasskeyCredentialModel.find({ userId: req.userId }, 'name createdAt credentialID')
    res.json(credentials.map(c => ({ id: c.credentialID, name: c.name, createdAt: c.createdAt })))
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.post('/register/begin', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await UserModel.findById(req.userId)
    if (!user) { res.status(404).json({ error: 'User not found' }); return }

    const existingCredentials = await PasskeyCredentialModel.find({ userId: user._id })

    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: rpID(),
      userName: user.username,
      userDisplayName: user.username,
      attestationType: 'none',
      excludeCredentials: existingCredentials.map(c => ({
        id: c.credentialID,
        transports: c.transports as AuthenticatorTransport[] | undefined,
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    })

    user.currentChallenge = options.challenge
    await user.save()

    res.json(options)
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.post('/register/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await UserModel.findById(req.userId)
    if (!user?.currentChallenge) { res.status(400).json({ error: 'No pending challenge' }); return }

    const body = req.body as RegistrationResponseJSON & { name?: string }

    let verification
    try {
      verification = await verifyRegistrationResponse({
        response: body,
        expectedChallenge: user.currentChallenge,
        expectedOrigin: origin(),
        expectedRPID: rpID(),
      })
    } catch {
      res.status(400).json({ error: 'Verification failed' })
      return
    }

    if (!verification.verified || !verification.registrationInfo) {
      res.status(400).json({ error: 'Verification failed' })
      return
    }

    const { credential } = verification.registrationInfo

    await PasskeyCredentialModel.create({
      userId: user._id,
      credentialID: credential.id,
      credentialPublicKey: Buffer.from(credential.publicKey),
      counter: credential.counter,
      transports: body.response.transports ?? [],
      name: body.name ?? 'Passkey',
    })

    user.currentChallenge = undefined
    await user.save()

    res.json({ message: 'Passkey registered' })
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.post('/login/begin', async (req, res) => {
  try {
    const { usernameOrEmail } = req.body as { usernameOrEmail?: unknown }
    if (typeof usernameOrEmail !== 'string') {
      res.status(401).json({ error: 'Authentication failed' })
      return
    }
    const user = await UserModel.findOne({
      $or: [
        { email: usernameOrEmail?.toLowerCase() },
        { username: usernameOrEmail },
      ],
    })
    if (!user) { res.status(401).json({ error: 'Authentication failed' }); return }

    const credentials = await PasskeyCredentialModel.find({ userId: user._id })

    const options = await generateAuthenticationOptions({
      rpID: rpID(),
      userVerification: 'preferred',
      allowCredentials: credentials.map(c => ({
        id: c.credentialID,
        transports: c.transports as AuthenticatorTransport[] | undefined,
      })),
    })

    user.currentChallenge = options.challenge
    await user.save()

    res.json(options)
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.post('/login/complete', async (req, res) => {
  try {
    const { usernameOrEmail } = req.body as { usernameOrEmail?: unknown }
    if (typeof usernameOrEmail !== 'string') {
      res.status(401).json({ error: 'Authentication failed' })
      return
    }
    const user = await UserModel.findOne({
      $or: [
        { email: usernameOrEmail?.toLowerCase() },
        { username: usernameOrEmail },
      ],
    })
    if (!user?.currentChallenge) { res.status(401).json({ error: 'Authentication failed' }); return }

    const body = req.body as AuthenticationResponseJSON & { usernameOrEmail?: string }
    const credential = await PasskeyCredentialModel.findOne({
      userId: user._id,
      credentialID: body.id,
    })
    if (!credential) { res.status(401).json({ error: 'Authentication failed' }); return }

    let verification
    try {
      verification = await verifyAuthenticationResponse({
        response: body,
        expectedChallenge: user.currentChallenge,
        expectedOrigin: origin(),
        expectedRPID: rpID(),
        credential: {
          id: credential.credentialID,
          publicKey: new Uint8Array(credential.credentialPublicKey),
          counter: credential.counter,
          transports: credential.transports as AuthenticatorTransport[] | undefined,
        },
      })
    } catch {
      res.status(401).json({ error: 'Authentication failed' })
      return
    }

    if (!verification.verified) { res.status(401).json({ error: 'Authentication failed' }); return }

    credential.counter = verification.authenticationInfo.newCounter
    await credential.save()

    user.currentChallenge = undefined
    await user.save()

    const secret = getJwtSecret()
    const token = jwt.sign({ userId: user._id.toString() }, secret, { expiresIn: '24h' })
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', secure: IS_PROD })
    res.json({ id: user._id.toString(), username: user.username, email: user.email })
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/

router.post('/register-new/begin', async (req, res) => {
  try {
    const { email, username } = req.body as { email?: string; username?: string }

    if (!email || !username || !EMAIL_RE.test(email) || !USERNAME_RE.test(username)) {
      res.status(400).json({ error: 'Validation failed' })
      return
    }

    // Purge expired pending-passkey stub accounts before checking uniqueness
    await UserModel.deleteMany({ registrationExpiresAt: { $lt: new Date() } })

    const existing = await UserModel.findOne({
      $or: [{ email: email.toLowerCase() }, { username }],
    })
    if (existing) { res.status(409).json({ error: 'Already exists' }); return }

    const randomHash = randomBytes(32).toString('hex')
    const user = await UserModel.create({
      email: email.toLowerCase(),
      username,
      passwordHash: randomHash,
      registrationExpiresAt: new Date(Date.now() + PASSKEY_REGISTRATION_TTL_MS),
    })

    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: rpID(),
      userName: user.username,
      userDisplayName: user.username,
      attestationType: 'none',
      excludeCredentials: [],
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    })

    user.currentChallenge = options.challenge
    await user.save()

    res.json(options)
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.post('/register-new/complete', async (req, res) => {
  try {
    const { email } = req.body as { email?: string }
    if (!email) { res.status(400).json({ error: 'Missing email' }); return }

    const user = await UserModel.findOne({ email: email.toLowerCase() })
    if (!user?.currentChallenge) { res.status(400).json({ error: 'No pending challenge' }); return }

    const body = req.body as RegistrationResponseJSON & { name?: string }

    let verification
    try {
      verification = await verifyRegistrationResponse({
        response: body,
        expectedChallenge: user.currentChallenge,
        expectedOrigin: origin(),
        expectedRPID: rpID(),
      })
    } catch {
      res.status(400).json({ error: 'Verification failed' })
      return
    }

    if (!verification.verified || !verification.registrationInfo) {
      res.status(400).json({ error: 'Verification failed' })
      return
    }

    const { credential } = verification.registrationInfo

    await PasskeyCredentialModel.create({
      userId: user._id,
      credentialID: credential.id,
      credentialPublicKey: Buffer.from(credential.publicKey),
      counter: credential.counter,
      transports: body.response.transports ?? [],
      name: body.name ?? 'Passkey',
    })

    user.currentChallenge = undefined
    user.registrationExpiresAt = undefined
    await user.save()

    const secret = getJwtSecret()
    const token = jwt.sign({ userId: user._id.toString() }, secret, { expiresIn: '24h' })
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', secure: IS_PROD })
    res.json({ id: user._id.toString(), username: user.username, email: user.email })
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

export default router
