import { defineStore } from 'pinia'
import { ref } from 'vue'
import { io, Socket } from 'socket.io-client'
import { router } from '@/router'
import type { DefenderReplayData, ReplayData, EffectEvent } from '@/game/types'

export type PlayerStatus = 'connected' | 'ready'

interface LobbyPlayer {
  id: string
  name: string
  status: PlayerStatus
}

 
function makeChannel<T>() {
  const queue: T[] = []
  let listener: ((item: T) => void) | null = null
  return {
    receive(item: T) {
      if (listener) {
        listener(item)
        listener = null
      } else {
        queue.push(item)
      }
    },
    wait(cb: (item: T) => void) {
      if (queue.length > 0) {
        cb(queue.shift()!)
      } else {
        listener = cb
      }
    },
    reset() {
      queue.length = 0
      listener = null
    },
  }
}

export const useLobbyStore = defineStore('lobby', () => {
  const lobbyId = ref<string | null>(null)
  const players = ref<LobbyPlayer[]>([])
  const error = ref<string | null>(null)
  const matchStarted = ref(false)
  const myRole = ref<'attacker' | 'defender' | null>(null)
  const inQueue = ref(false)
  const queueError = ref<string | null>(null)
  const isRanked = ref(false)
  let _pendingRanked = false

  let socket: Socket | null = null
  let liveFrameListener: ((frame: { x: number; y: number; facing: 1 | -1 }) => void) | null = null
  let liveShotListener: ((shot: { startX: number; startY: number; vx: number; vy: number }) => void) | null = null
  let liveEffectListener: ((effect: EffectEvent) => void) | null = null
  let liveTimerListener: ((seconds: number) => void) | null = null
  let restartVoteListener: (() => void) | null = null

  const gameStartCh = makeChannel<string>()
  const attackerReplayCh = makeChannel<{ replay: ReplayData; roundsCompleted: number }>()
  const defenderReplyCh = makeChannel<{ defReplay: DefenderReplayData; defenderWon: boolean }>()
  const gameOverCh = makeChannel<string>()
  const restartCh = makeChannel<void>()

  // Registers every server-event listener shared by the manual-lobby and
  // ranked flows. Both connect() and connectRanked() reuse this so the game
  // relays behave identically once a match starts.
  function registerListeners(s: Socket) {
    s.on('lobby-update', (updated: LobbyPlayer[]) => {
      players.value = updated
    })

    s.on('lobby-full', () => {
      error.value = 'Diese Lobby ist voll.'
    })

    s.on('lobby-error', ({ message }: { message: string }) => {
      error.value = message
    })

    s.on('opponent-disconnected', () => {
      error.value = 'Gegner hat die Verbindung getrennt.'
    })

    s.on('match-start', ({ lobbyId: matchLobbyId, players: matchPlayers, mapId }: { lobbyId: string; players: LobbyPlayer[]; mapId?: string }) => {
      matchStarted.value = true
      isRanked.value = _pendingRanked
      // Adopt the server-assigned lobby id: ranked matches generate it only at
      // match time, and all subsequent game:* relays target lobbyId.value.
      lobbyId.value = matchLobbyId
      myRole.value = s.id === matchPlayers[0]?.id ? 'attacker' : 'defender'
      // Ranked matches carry a preselected map; pass it through so the attacker
      // skips map selection. Manual lobbies omit it and pick a map as before.
      const mapParam = mapId ? `&map=${encodeURIComponent(mapId)}` : ''
      router.push(`/game?mode=online&lobby=${matchLobbyId}${mapParam}`)
    })

    s.on('game:start', ({ mapId }: { mapId: string }) => {
      gameStartCh.receive(mapId)
    })

    s.on('game:attacker-replay', ({ replay, roundsCompleted }: { replay: ReplayData; roundsCompleted: number }) => {
      attackerReplayCh.receive({ replay, roundsCompleted })
    })

    s.on('game:defender-replay', ({ defReplay, defenderWon }: { defReplay: DefenderReplayData; defenderWon: boolean }) => {
      defenderReplyCh.receive({ defReplay, defenderWon })
    })

    s.on('game:over', ({ winner }: { winner: string }) => {
      gameOverCh.receive(winner)
    })

    s.on('game:live-frame', ({ frame }: { frame: { x: number; y: number; facing: 1 | -1 } }) => {
      liveFrameListener?.(frame)
    })

    s.on('game:live-shot', ({ shot }: { shot: { startX: number; startY: number; vx: number; vy: number } }) => {
      liveShotListener?.(shot)
    })

    s.on('game:live-effect', ({ effect }: { effect: EffectEvent }) => {
      liveEffectListener?.(effect)
    })

    s.on('game:live-timer', ({ seconds }: { seconds: number }) => {
      liveTimerListener?.(seconds)
    })

    s.on('game:restart-vote', () => {
      restartVoteListener?.()
    })

    s.on('game:restart', () => {
      restartCh.receive()
    })
  }

  function connect(id: string, playerName: string, password?: string) {
    lobbyId.value = id
    error.value = null
    matchStarted.value = false
    myRole.value = null
    _pendingRanked = false

    socket = io({ path: '/socket.io' })
    registerListeners(socket)
    socket.emit('join-lobby', {
      lobbyId: id,
      playerName,
      ...(password !== undefined ? { password } : {}),
    })
  }

  // Joins the ranked matchmaking queue. Authentication is enforced server-side
  // via the httpOnly JWT cookie (sent automatically on same-origin sockets);
  // the server matches us into a regular lobby and emits the shared match-start.
  function connectRanked(playerName: string) {
    lobbyId.value = null
    error.value = null
    queueError.value = null
    matchStarted.value = false
    myRole.value = null
    inQueue.value = false
    _pendingRanked = true
    isRanked.value = false

    socket = io({ path: '/socket.io' })
    registerListeners(socket)

    socket.on('ranked-queued', () => {
      inQueue.value = true
    })

    socket.on('ranked-error', ({ message }: { message: string }) => {
      queueError.value = message
      inQueue.value = false
    })

    socket.emit('join-ranked-queue', { playerName })
  }

  function leaveRankedQueue() {
    socket?.emit('leave-ranked-queue')
    inQueue.value = false
    queueError.value = null
    disconnect()
  }

  function setReady() {
    socket?.emit('player-ready', { lobbyId: lobbyId.value })
  }

  function clearError() {
    error.value = null
  }

  function disconnect() {
    socket?.disconnect()
    socket = null
    lobbyId.value = null
    players.value = []
    error.value = null
    matchStarted.value = false
    myRole.value = null
    inQueue.value = false
    queueError.value = null
    isRanked.value = false
    _pendingRanked = false
    liveFrameListener = null
    liveShotListener = null
    liveEffectListener = null
    liveTimerListener = null
    restartVoteListener = null
    gameStartCh.reset()
    attackerReplayCh.reset()
    defenderReplyCh.reset()
    gameOverCh.reset()
    restartCh.reset()
  }

  function emitMapSelected(mapId: string) {
    socket?.emit('game:map-selected', { lobbyId: lobbyId.value, mapId })
  }

  function emitAttackerReplay(replay: ReplayData, roundsCompleted: number) {
    socket?.emit('game:attacker-replay', { lobbyId: lobbyId.value, replay, roundsCompleted })
  }

  function emitDefenderReplay(defReplay: DefenderReplayData, defenderWon: boolean) {
    socket?.emit('game:defender-replay', { lobbyId: lobbyId.value, defReplay, defenderWon })
  }

  function emitGameOver(winner: string) {
    socket?.emit('game:over', { lobbyId: lobbyId.value, winner })
  }

  function emitLiveFrame(frame: { x: number; y: number; facing: 1 | -1 }) {
    socket?.emit('game:live-frame', { lobbyId: lobbyId.value, frame })
  }

  function onLiveFrame(cb: (frame: { x: number; y: number; facing: 1 | -1 }) => void) {
    liveFrameListener = cb
  }

  function offLiveFrame() {
    liveFrameListener = null
  }

  function emitLiveShot(shot: { startX: number; startY: number; vx: number; vy: number }) {
    socket?.emit('game:live-shot', { lobbyId: lobbyId.value, shot })
  }

  function onLiveShot(cb: (shot: { startX: number; startY: number; vx: number; vy: number }) => void) {
    liveShotListener = cb
  }

  function offLiveShot() {
    liveShotListener = null
  }

  function emitLiveEffect(effect: EffectEvent) {
    socket?.emit('game:live-effect', { lobbyId: lobbyId.value, effect })
  }

  function onLiveEffect(cb: (effect: EffectEvent) => void) {
    liveEffectListener = cb
  }

  function offLiveEffect() {
    liveEffectListener = null
  }

  function emitLiveTimer(seconds: number) {
    socket?.emit('game:live-timer', { lobbyId: lobbyId.value, seconds })
  }

  function onLiveTimer(cb: (seconds: number) => void) {
    liveTimerListener = cb
  }

  function offLiveTimer() {
    liveTimerListener = null
  }

  function emitRestartVote() {
    socket?.emit('game:restart-vote', { lobbyId: lobbyId.value })
  }

  function onRestartVote(cb: () => void) {
    restartVoteListener = cb
  }

  function offRestartVote() {
    restartVoteListener = null
  }

  function waitForRestart(cb: () => void) {
    restartCh.wait(cb)
  }

  function resetGameChannels() {
    gameStartCh.reset()
    attackerReplayCh.reset()
    defenderReplyCh.reset()
    gameOverCh.reset()
    restartCh.reset()
  }

  function waitForGameStart(cb: (mapId: string) => void) {
    gameStartCh.wait(cb)
  }

  function waitForAttackerReplay(cb: (payload: { replay: ReplayData; roundsCompleted: number }) => void) {
    attackerReplayCh.wait(cb)
  }

  function waitForDefenderReply(cb: (result: { defReplay: DefenderReplayData; defenderWon: boolean }) => void) {
    defenderReplyCh.wait(cb)
  }

  function waitForGameOver(cb: (winner: string) => void) {
    gameOverCh.wait(cb)
  }

  return {
    lobbyId,
    players,
    error,
    matchStarted,
    myRole,
    inQueue,
    queueError,
    isRanked,
    connect,
    connectRanked,
    leaveRankedQueue,
    setReady,
    clearError,
    disconnect,
    emitMapSelected,
    emitAttackerReplay,
    emitDefenderReplay,
    emitGameOver,
    emitLiveFrame,
    onLiveFrame,
    offLiveFrame,
    emitLiveShot,
    onLiveShot,
    offLiveShot,
    emitLiveEffect,
    onLiveEffect,
    offLiveEffect,
    emitLiveTimer,
    onLiveTimer,
    offLiveTimer,
    emitRestartVote,
    onRestartVote,
    offRestartVote,
    waitForRestart,
    resetGameChannels,
    waitForGameStart,
    waitForAttackerReplay,
    waitForDefenderReply,
    waitForGameOver,
  }
})
