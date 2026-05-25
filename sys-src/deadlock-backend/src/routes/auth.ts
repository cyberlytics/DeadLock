import { Router } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { UserModel } from '../models/User'

const router = Router()
const BCRYPT_ROUNDS = 10
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/

router.post('/register', async (req, res) => {
  const { email, username, password } = req.body as Record<string, string>
  if (!EMAIL_RE.test(email) || !USERNAME_RE.test(username) || !password) {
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
  const { usernameOrEmail, password } = req.body as Record<string, string>
  const secret = process.env.JWT_SECRET ?? 'change-me-in-production'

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
    res.cookie('pendingToken', pendingToken, { httpOnly: true, sameSite: 'lax' })
    res.json({ requiresTotp: true })
    return
  }

  const token = jwt.sign({ userId: user._id.toString() }, secret, { expiresIn: '24h' })
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax' })
  res.json({ id: user._id.toString(), username: user.username, email: user.email })
})

router.post('/logout', (_req, res) => {
  res.clearCookie('token')
  res.clearCookie('pendingToken')
  res.json({ message: 'Logged out' })
})

export default router
