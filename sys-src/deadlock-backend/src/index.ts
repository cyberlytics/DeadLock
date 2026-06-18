import { createApp } from './app'
import { connectDB } from './db/connection'
import { createServer } from 'node:http'
import { Server as SocketServer } from 'socket.io'
import { registerLobbyHandlers } from './socket/lobbyHandler'
import { registerRankedHandlers, startRankedMatchmaking } from './socket/rankedHandler'
import { getJwtSecret } from './utils/jwt-secret'

// Fail fast if JWT_SECRET is not configured — never start with a missing secret
getJwtSecret()

const PORT = Number(process.env.PORT ?? 3000)
const FRONTEND_URL = process.env.FRONTEND_URL ?? 'http://localhost:5173'

const { app } = createApp()
const httpServer = createServer(app)

const io = new SocketServer(httpServer, {
  cors: { origin: FRONTEND_URL, credentials: true },
})
io.on('connection', (socket) => {
  registerLobbyHandlers(io, socket)
  registerRankedHandlers(io, socket)
})
startRankedMatchmaking(io)

connectDB()
  .then(() => {
    httpServer.listen(PORT, () => console.log(`Backend listening on :${PORT}`))
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err)
    process.exit(1)
  })
