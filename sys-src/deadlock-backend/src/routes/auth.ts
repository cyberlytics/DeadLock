import { Router } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { db } from '../db/connection'

const router = Router()
// JWT_SECRET muss in .env gesetzt werden — Default nur für lokale Entwicklung
const SECRET = process.env.JWT_SECRET ?? 'change-me-in-production'
const BCRYPT_ROUNDS = 10
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/  // 3–20 Zeichen, alphanumerisch + _ und -

// POST /auth/register — Neuen User anlegen
router.post('/register', async (req, res) => {
  const { email, username, password } = req.body as Record<string, string>
  if (!EMAIL_RE.test(email) || !USERNAME_RE.test(username) || !password) {
    res.status(400).json({ error: 'Validation failed' })
    return
  }
  try {
    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS)
    await db.query(
      'INSERT INTO users (email, username, password_hash) VALUES ($1, $2, $3)',
      [email, username, hash],
    )
    res.status(201).json({ message: 'Created' })
  } catch (err: unknown) {
    // PostgreSQL Error-Code 23505 = UNIQUE constraint violation (Email oder Username bereits vergeben)
    const pg = err as { code?: string }
    if (pg.code === '23505') { res.status(409).json({ error: 'Already exists' }); return }
    res.status(500).json({ error: 'Internal error' })
  }
})

// POST /auth/login — Login mit Email oder Username
router.post('/login', async (req, res) => {
  const { usernameOrEmail, password } = req.body as Record<string, string>
  const result = await db.query(
    'SELECT * FROM users WHERE email = $1 OR username = $1',
    [usernameOrEmail],
  )
  const user = result.rows[0]
  if (!user || !(await bcrypt.compare(password, user.password_hash as string))) {
    res.status(401).json({ error: 'Invalid credentials' })
    return
  }
  // JWT in httpOnly-Cookie — kein JavaScript-Zugriff, XSS-sicher
  const token = jwt.sign({ userId: user.id }, SECRET, { expiresIn: '24h' })
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax' })
  res.json({ id: user.id, username: user.username, email: user.email })
})

// POST /auth/logout — Cookie löschen (clientseitig kein Token-Invalidierung nötig bei httpOnly)
router.post('/logout', (_req, res) => {
  res.clearCookie('token')
  res.json({ message: 'Logged out' })
})

export default router
