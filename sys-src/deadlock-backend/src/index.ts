import { createApp } from './app'
import { createServer } from 'node:http'
import { Server as SocketServer } from 'socket.io'
import { registerLobbyHandlers } from './socket/lobbyHandler'

const PORT = Number(process.env.PORT ?? 3000)

const { app } = createApp()
const httpServer = createServer(app)
const io = new SocketServer(httpServer, { cors: { origin: '*' } })

io.on('connection', (socket) => registerLobbyHandlers(io, socket))

httpServer.listen(PORT, () => console.log(`Backend listening on :${PORT}`))
