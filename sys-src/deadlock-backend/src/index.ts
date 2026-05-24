import { createApp } from './app'
import { createServer } from 'node:http'
import { Server as SocketServer } from 'socket.io'
import { registerLobbyHandlers } from './socket/lobbyHandler'

const PORT = Number(process.env.PORT ?? 3000)

// Express-App und HTTP-Server trennen, damit Socket.io denselben Port nutzen kann
const { app } = createApp()
const httpServer = createServer(app)

// CORS '*' nur für Entwicklung — in Produktion auf FRONTEND_URL einschränken
const io = new SocketServer(httpServer, { cors: { origin: '*' } })

// Jede neue Socket-Verbindung erhält eigene Lobby-Event-Handler (stateless pro Socket)
io.on('connection', (socket) => registerLobbyHandlers(io, socket))

httpServer.listen(PORT, () => console.log(`Backend listening on :${PORT}`))
