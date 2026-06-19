import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import authRoutes from './routes/auth'
import totpRoutes from './routes/totp'
import passkeyRoutes from './routes/passkey'
import matchRoutes from './routes/matches'
import leaderboardRoutes from './routes/leaderboard'
import statsRoutes from './routes/stats'
import lobbyRoutes from './routes/lobby'
import mapsRoutes from './routes/maps'

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
  skip: () => process.env.NODE_ENV === 'test',
})

export function createApp() {
  const app = express()
  app.use(helmet())
  app.use(cors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:5173', credentials: true }))
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())

  app.use('/api/auth', authLimiter, authRoutes)
  app.use('/api/auth/totp', authLimiter, totpRoutes)
  app.use('/api/auth/passkey', authLimiter, passkeyRoutes)
  app.use('/api/matches', matchRoutes)
  app.use('/api/leaderboard', leaderboardRoutes)
  app.use('/api/stats', statsRoutes)
  app.use('/api/lobby', lobbyRoutes)
  app.use('/api/maps', mapsRoutes)

  return { app }
}
