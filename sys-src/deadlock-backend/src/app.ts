import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import authRoutes from './routes/auth'
import totpRoutes from './routes/totp'
import passkeyRoutes from './routes/passkey'
import matchRoutes from './routes/matches'
import leaderboardRoutes from './routes/leaderboard'
import statsRoutes from './routes/stats'
import lobbyRoutes from './routes/lobby'
import mapsRoutes from './routes/maps'

export function createApp() {
  const app = express()
  app.use(cors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:5173', credentials: true }))
  app.use(express.json())
  app.use(cookieParser())

  app.use('/api/auth', authRoutes)
  app.use('/api/auth/totp', totpRoutes)
  app.use('/api/auth/passkey', passkeyRoutes)
  app.use('/api/matches', matchRoutes)
  app.use('/api/leaderboard', leaderboardRoutes)
  app.use('/api/stats', statsRoutes)
  app.use('/api/lobby', lobbyRoutes)
  app.use('/api/maps', mapsRoutes)

  return { app }
}
