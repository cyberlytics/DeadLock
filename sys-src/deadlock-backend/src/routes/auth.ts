import { Router } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { UserModel } from '../models/User'
import { getJwtSecret } from '../utils/jwt-secret'

const router = Router()
const BCRYPT_ROUNDS = 10
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 1000
const IS_PROD = process.env.NODE_ENV === 'production'

router.post('/register', async (req, res) => {
  const { email, username, password } = req.body as Record<string, string>
  if (
    typeof email !== 'string' ||
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    !EMAIL_RE.test(email) ||
    !USERNAME_RE.test(username) ||
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    res.status(400).json({ error: 'Validation failed' })
    return
  }
  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
    await UserModel.create({ email, username, passwordHash })
    res.status(201).json({ message: 'Created' })
  } catch (err: unknown) {
    const mongo = err as { code?: number }
    if (mongo.code === 11000) { res.status(409).json({ error: 'Already exists' }); return }
    res.status(500).json({ error: 'Internal error' })
  }
})

router.post('/login', async (req, res) => {
  try {
    const { usernameOrEmail, password } = req.body as Record<string, unknown>
    if (typeof usernameOrEmail !== 'string' || typeof password !== 'string') {
      res.status(401).json({ error: 'Invalid credentials' })
      return
    }
    const secret = getJwtSecret()

    const user = await UserModel.findOne({
      $or: [{ email: usernameOrEmail?.toLowerCase() }, { username: usernameOrEmail }],
    })
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ error: 'Invalid credentials' })
      return
    }

    if (user.totpEnabled) {
      const pendingToken = jwt.sign(
        { userId: user._id.toString(), purpose: 'totp-pending' },
        secret,
        { expiresIn: '5m' },
      )
      res.cookie('pendingToken', pendingToken, { httpOnly: true, sameSite: 'lax', secure: IS_PROD })
      res.json({ requiresTotp: true })
      return
    }

    const token = jwt.sign({ userId: user._id.toString() }, secret, { expiresIn: '24h' })
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', secure: IS_PROD })
    res.json({ id: user._id.toString(), username: user.username, email: user.email })
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.post('/logout', (_req, res) => {
  res.clearCookie('token')
  res.clearCookie('pendingToken')
  res.json({ message: 'Logged out' })
})

export default router
