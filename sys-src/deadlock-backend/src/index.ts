import { createApp } from './app'
import { connectDB } from './db/connection'
import { createServer } from 'node:http'
import { Server as SocketServer } from 'socket.io'
import { registerLobbyHandlers } from './socket/lobbyHandler'
import { registerRankedHandlers, startRankedMatchmaking } from './socket/rankedHandler'

const PORT = Number(process.env.PORT ?? 3000)

const { app } = createApp()
const httpServer = createServer(app)

const io = new SocketServer(httpServer, { cors: { origin: '*' } })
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
