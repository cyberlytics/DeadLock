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

  let socket: Socket | null = null
  let liveFrameListener: ((frame: { x: number; y: number; facing: 1 | -1 }) => void) | null = null
  let liveShotListener: ((shot: { startX: number; startY: number; vx: number; vy: number }) => void) | null = null
  let liveEffectListener: ((effect: EffectEvent) => void) | null = null
  let liveTimerListener: ((seconds: number) => void) | null = null
  let restartVoteListener: (() => void) | null = null

  const gameStartCh = makeChannel<string>()
  const attackerReplayCh = makeChannel<ReplayData>()
  const defenderReplyCh = makeChannel<{ defReplay: DefenderReplayData; defenderWon: boolean }>()
  const gameOverCh = makeChannel<string>()
  const restartCh = makeChannel<void>()

  function connect(id: string, playerName: string, password?: string) {
    lobbyId.value = id
    error.value = null
    matchStarted.value = false
    myRole.value = null

    socket = io({ path: '/socket.io' })
    socket.emit('join-lobby', {
      lobbyId: id,
      playerName,
      ...(password !== undefined ? { password } : {}),
    })

    socket.on('lobby-update', (updated: LobbyPlayer[]) => {
      players.value = updated
    })

    socket.on('lobby-full', () => {
      error.value = 'Diese Lobby ist voll.'
    })

    socket.on('lobby-error', ({ message }: { message: string }) => {
      error.value = message
    })

    socket.on('opponent-disconnected', () => {
      error.value = 'Gegner hat die Verbindung getrennt.'
    })

    socket.on('match-start', ({ lobbyId: matchLobbyId, players: matchPlayers }: { lobbyId: string; players: LobbyPlayer[] }) => {
      matchStarted.value = true
      myRole.value = socket?.id === matchPlayers[0]?.id ? 'attacker' : 'defender'
      router.push(`/game?mode=online&lobby=${matchLobbyId}`)
    })

    socket.on('game:start', ({ mapId }: { mapId: string }) => {
      gameStartCh.receive(mapId)
    })

    socket.on('game:attacker-replay', ({ replay }: { replay: ReplayData }) => {
      attackerReplayCh.receive(replay)
    })

    socket.on('game:defender-replay', ({ defReplay, defenderWon }: { defReplay: DefenderReplayData; defenderWon: boolean }) => {
      defenderReplyCh.receive({ defReplay, defenderWon })
    })

    socket.on('game:over', ({ winner }: { winner: string }) => {
      gameOverCh.receive(winner)
    })

    socket.on('game:live-frame', ({ frame }: { frame: { x: number; y: number; facing: 1 | -1 } }) => {
      liveFrameListener?.(frame)
    })

    socket.on('game:live-shot', ({ shot }: { shot: { startX: number; startY: number; vx: number; vy: number } }) => {
      liveShotListener?.(shot)
    })

    socket.on('game:live-effect', ({ effect }: { effect: EffectEvent }) => {
      liveEffectListener?.(effect)
    })

    socket.on('game:live-timer', ({ seconds }: { seconds: number }) => {
      liveTimerListener?.(seconds)
    })

    socket.on('game:restart-vote', () => {
      restartVoteListener?.()
    })

    socket.on('game:restart', () => {
      restartCh.receive()
    })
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

  function emitAttackerReplay(replay: ReplayData) {
    socket?.emit('game:attacker-replay', { lobbyId: lobbyId.value, replay })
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

  function waitForAttackerReplay(cb: (replay: ReplayData) => void) {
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
    connect,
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
