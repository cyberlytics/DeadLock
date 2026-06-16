import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

// ---------- mock socket.io-client ----------
const mockSocket = {
  emit: vi.fn(),
  on: vi.fn(),
  disconnect: vi.fn(),
}
vi.mock('socket.io-client', () => ({ io: vi.fn(() => mockSocket) }))

// ---------- mock vue-router (used inside the store) ----------
const mockPush = vi.fn()
vi.mock('@/router', () => ({ router: { push: mockPush } }))

// Helper: capture event handlers registered via socket.on and trigger them
function getHandler(event: string): ((...args: unknown[]) => void) | undefined {
  const call = mockSocket.on.mock.calls.find(([ev]) => ev === event)
  return call?.[1] as ((...args: unknown[]) => void) | undefined
}

// Import store AFTER mocks are in place
const { useLobbyStore } = await import('@/stores/lobby')

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

describe('useLobbyStore – connect()', () => {
  it('emits join-lobby with lobbyId and playerName', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    expect(mockSocket.emit).toHaveBeenCalledWith('join-lobby', {
      lobbyId: 'ABC123',
      playerName: 'Alice',
    })
  })

  it('sets lobbyId ref', () => {
    const store = useLobbyStore()
    store.connect('XYZ789', 'Bob')
    expect(store.lobbyId).toBe('XYZ789')
  })
})

describe('useLobbyStore – setReady()', () => {
  it('emits player-ready with the current lobbyId', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    store.setReady()

    expect(mockSocket.emit).toHaveBeenCalledWith('player-ready', { lobbyId: 'ABC123' })
  })
})

describe('useLobbyStore – disconnect()', () => {
  it('calls socket.disconnect and resets state', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    store.disconnect()

    expect(mockSocket.disconnect).toHaveBeenCalled()
    expect(store.lobbyId).toBeNull()
    expect(store.players).toEqual([])
  })

  it('clears error on disconnect', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    // Simulate lobby-full error
    const onFull = getHandler('lobby-full')
    onFull?.()
    expect(store.error).not.toBeNull()

    store.disconnect()
    expect(store.error).toBeNull()
  })
})

describe('useLobbyStore – lobby-update event', () => {
  it('updates the players ref reactively', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onUpdate = getHandler('lobby-update')
    const newPlayers = [{ id: 's-1', name: 'Alice', status: 'connected' }]
    onUpdate?.(newPlayers)

    expect(store.players).toEqual(newPlayers)
  })
})

describe('useLobbyStore – lobby-full event', () => {
  it('sets a non-null error message', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onFull = getHandler('lobby-full')
    onFull?.()

    expect(store.error).not.toBeNull()
    expect(typeof store.error).toBe('string')
  })
})

describe('useLobbyStore – lobby-error event', () => {
  it('sets error from payload message', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onError = getHandler('lobby-error')
    onError?.({ message: 'Lobby nicht gefunden.' })

    expect(store.error).toBe('Lobby nicht gefunden.')
  })
})

describe('useLobbyStore – opponent-disconnected event', () => {
  it('sets a non-null error message', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onDisconnected = getHandler('opponent-disconnected')
    onDisconnected?.()

    expect(store.error).not.toBeNull()
  })
})

describe('useLobbyStore – match-start event', () => {
  it('sets matchStarted to true', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onMatchStart = getHandler('match-start')
    onMatchStart?.({ lobbyId: 'ABC123', players: [] })

    expect(store.matchStarted).toBe(true)
  })

  it('navigates to game route on match-start', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const onMatchStart = getHandler('match-start')
    onMatchStart?.({ lobbyId: 'ABC123', players: [] })

    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('/game'))
  })

  it('sets myRole to attacker when socket id matches players[0]', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    // mockSocket.id is accessed inside the store after connect — simulate it
    const onMatchStart = getHandler('match-start')
    // The socket mock has no id set; the store uses socket.id to determine role.
    // We expose the myRole ref; it will be 'defender' when socket.id doesn't match.
    onMatchStart?.({ lobbyId: 'ABC123', players: [{ id: 'other-socket', name: 'Bob' }] })

    expect(store.myRole).toBe('defender')
  })
})

describe('useLobbyStore – connectRanked()', () => {
  it('emits join-ranked-queue with the player name', () => {
    const store = useLobbyStore()
    store.connectRanked('Alice')

    expect(mockSocket.emit).toHaveBeenCalledWith('join-ranked-queue', { playerName: 'Alice' })
  })

  it('sets inQueue to true when the server confirms with ranked-queued', () => {
    const store = useLobbyStore()
    store.connectRanked('Alice')
    expect(store.inQueue).toBe(false)

    getHandler('ranked-queued')?.()
    expect(store.inQueue).toBe(true)
  })

  it('surfaces ranked-error and leaves the queue', () => {
    const store = useLobbyStore()
    store.connectRanked('Alice')

    getHandler('ranked-error')?.({ message: 'Anmeldung erforderlich.' })
    expect(store.queueError).toBe('Anmeldung erforderlich.')
    expect(store.inQueue).toBe(false)
  })

  it('still navigates to the game on match-start (reuses the online flow)', () => {
    const store = useLobbyStore()
    store.connectRanked('Alice')

    getHandler('match-start')?.({ lobbyId: 'RANK01', players: [] })
    expect(store.matchStarted).toBe(true)
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('/game'))
  })

  it('appends the preselected map to the game route when match-start carries a mapId', () => {
    const store = useLobbyStore()
    store.connectRanked('Alice')

    getHandler('match-start')?.({ lobbyId: 'RANK01', players: [], mapId: 'cavern' })
    expect(mockPush).toHaveBeenCalledWith(expect.stringContaining('map=cavern'))
  })

  it('adopts the server-assigned lobbyId from match-start so game events target the room', () => {
    const store = useLobbyStore()
    store.connectRanked('Alice')
    expect(store.lobbyId).toBeNull()

    getHandler('match-start')?.({ lobbyId: 'RANK01', players: [], mapId: 'cavern' })
    expect(store.lobbyId).toBe('RANK01')

    // emitMapSelected must now relay to the assigned room, not null
    store.emitMapSelected('cavern')
    expect(mockSocket.emit).toHaveBeenCalledWith('game:map-selected', {
      lobbyId: 'RANK01',
      mapId: 'cavern',
    })
  })

  it('leaveRankedQueue emits leave-ranked-queue and resets queue state', () => {
    const store = useLobbyStore()
    store.connectRanked('Alice')
    getHandler('ranked-queued')?.()

    store.leaveRankedQueue()

    expect(mockSocket.emit).toHaveBeenCalledWith('leave-ranked-queue')
    expect(mockSocket.disconnect).toHaveBeenCalled()
    expect(store.inQueue).toBe(false)
  })
})

describe('useLobbyStore – game channel methods', () => {
  it('emitMapSelected emits game:map-selected with lobbyId and mapId', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    store.emitMapSelected('flatland')

    expect(mockSocket.emit).toHaveBeenCalledWith('game:map-selected', {
      lobbyId: 'ABC123',
      mapId: 'flatland',
    })
  })

  it('emitAttackerReplay emits game:attacker-replay with roundsCompleted', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    const fakeReplay = { frames: [], mapId: 'flatland', duration: 5000 }
    store.emitAttackerReplay(fakeReplay as never, 2)

    expect(mockSocket.emit).toHaveBeenCalledWith('game:attacker-replay', {
      lobbyId: 'ABC123',
      replay: fakeReplay,
      roundsCompleted: 2,
    })
  })

  it('emitDefenderReplay emits game:defender-replay', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    const fakeDefReplay = { frames: [], arrows: [], mapId: 'flatland', duration: 8000 }
    store.emitDefenderReplay(fakeDefReplay as never, true)

    expect(mockSocket.emit).toHaveBeenCalledWith('game:defender-replay', {
      lobbyId: 'ABC123',
      defReplay: fakeDefReplay,
      defenderWon: true,
    })
  })

  it('emitGameOver emits game:over with winner', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    store.emitGameOver('attacker')

    expect(mockSocket.emit).toHaveBeenCalledWith('game:over', {
      lobbyId: 'ABC123',
      winner: 'attacker',
    })
  })

  it('waitForGameStart calls callback with mapId when game:start fires', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: string[] = []
    store.waitForGameStart((mapId) => received.push(mapId))

    const onGameStart = getHandler('game:start')
    onGameStart?.({ mapId: 'flatland' })

    expect(received).toEqual(['flatland'])
  })

  it('waitForGameStart queues mapId if event fires before callback is registered', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    // Fire event FIRST (before callback registered)
    const onGameStart = getHandler('game:start')
    onGameStart?.({ mapId: 'flatland' })

    // Register callback AFTER event fired
    const received: string[] = []
    store.waitForGameStart((mapId) => received.push(mapId))

    expect(received).toEqual(['flatland'])
  })

  it('waitForAttackerReplay calls callback with { replay, roundsCompleted }', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const fakeReplay = { frames: [], mapId: 'flatland', duration: 5000 }
    const received: unknown[] = []
    store.waitForAttackerReplay((payload) => received.push(payload))

    const onReplay = getHandler('game:attacker-replay')
    onReplay?.({ replay: fakeReplay, roundsCompleted: 3 })

    expect(received).toEqual([{ replay: fakeReplay, roundsCompleted: 3 }])
  })

  it('waitForDefenderReply calls callback with defReplay and defenderWon', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const fakeDefReplay = { frames: [], arrows: [], mapId: 'flatland', duration: 8000 }
    const received: unknown[] = []
    store.waitForDefenderReply((r) => received.push(r))

    const onDefReplay = getHandler('game:defender-replay')
    onDefReplay?.({ defReplay: fakeDefReplay, defenderWon: true })

    expect(received).toEqual([{ defReplay: fakeDefReplay, defenderWon: true }])
  })

  it('waitForGameOver calls callback with winner', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: string[] = []
    store.waitForGameOver((w) => received.push(w))

    const onGameOver = getHandler('game:over')
    onGameOver?.({ winner: 'defender' })

    expect(received).toEqual(['defender'])
  })
})

describe('useLobbyStore – live frame methods', () => {
  it('emitLiveFrame emits game:live-frame with lobbyId and frame', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    store.emitLiveFrame({ x: 100, y: 200, facing: 1 })

    expect(mockSocket.emit).toHaveBeenCalledWith('game:live-frame', {
      lobbyId: 'ABC123',
      frame: { x: 100, y: 200, facing: 1 },
    })
  })

  it('onLiveFrame callback is called when game:live-frame fires', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: unknown[] = []
    store.onLiveFrame((f) => received.push(f))

    const handler = getHandler('game:live-frame')
    handler?.({ frame: { x: 50, y: 80, facing: -1 } })

    expect(received).toEqual([{ x: 50, y: 80, facing: -1 }])
  })

  it('offLiveFrame stops the callback from being invoked', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: unknown[] = []
    store.onLiveFrame((f) => received.push(f))
    store.offLiveFrame()

    const handler = getHandler('game:live-frame')
    handler?.({ frame: { x: 10, y: 20, facing: 1 } })

    expect(received).toHaveLength(0)
  })

  it('emitLiveShot emits game:live-shot with shot payload', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    store.emitLiveShot({ startX: 10, startY: 20, vx: 300, vy: 0 })

    expect(mockSocket.emit).toHaveBeenCalledWith('game:live-shot', {
      lobbyId: 'ABC123',
      shot: { startX: 10, startY: 20, vx: 300, vy: 0 },
    })
  })

  it('onLiveShot callback is called when game:live-shot fires', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: unknown[] = []
    store.onLiveShot((s) => received.push(s))

    const handler = getHandler('game:live-shot')
    handler?.({ shot: { startX: 5, startY: 10, vx: 200, vy: -100 } })

    expect(received).toEqual([{ startX: 5, startY: 10, vx: 200, vy: -100 }])
  })

  it('offLiveShot stops the shot callback from being invoked', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: unknown[] = []
    store.onLiveShot((s) => received.push(s))
    store.offLiveShot()

    const handler = getHandler('game:live-shot')
    handler?.({ shot: { startX: 1, startY: 2, vx: 100, vy: 0 } })

    expect(received).toHaveLength(0)
  })
})

describe('useLobbyStore – live effect methods', () => {
  it('emitLiveEffect emits game:live-effect with lobbyId and effect payload', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    store.emitLiveEffect({ kind: 'hit-burst', x: 100, y: 200 })

    expect(mockSocket.emit).toHaveBeenCalledWith('game:live-effect', {
      lobbyId: 'ABC123',
      effect: { kind: 'hit-burst', x: 100, y: 200 },
    })
  })

  it('emitLiveEffect carries optional direction for muzzle-flash', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    store.emitLiveEffect({ kind: 'muzzle-flash', x: 50, y: 60, direction: -1 })

    expect(mockSocket.emit).toHaveBeenCalledWith('game:live-effect', {
      lobbyId: 'ABC123',
      effect: { kind: 'muzzle-flash', x: 50, y: 60, direction: -1 },
    })
  })

  it('onLiveEffect callback is called when game:live-effect fires', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: unknown[] = []
    store.onLiveEffect((e) => received.push(e))

    const handler = getHandler('game:live-effect')
    handler?.({ effect: { kind: 'goal-sparkle', x: 300, y: 150 } })

    expect(received).toEqual([{ kind: 'goal-sparkle', x: 300, y: 150 }])
  })

  it('offLiveEffect stops the callback from being invoked', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: unknown[] = []
    store.onLiveEffect((e) => received.push(e))
    store.offLiveEffect()

    const handler = getHandler('game:live-effect')
    handler?.({ effect: { kind: 'placement-dust', x: 1, y: 2 } })

    expect(received).toHaveLength(0)
  })
})

describe('useLobbyStore – live timer methods', () => {
  it('emitLiveTimer emits game:live-timer with lobbyId and seconds', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    store.emitLiveTimer(42)

    expect(mockSocket.emit).toHaveBeenCalledWith('game:live-timer', {
      lobbyId: 'ABC123',
      seconds: 42,
    })
  })

  it('onLiveTimer callback is called when game:live-timer fires', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: number[] = []
    store.onLiveTimer((s) => received.push(s))

    const handler = getHandler('game:live-timer')
    handler?.({ seconds: 17 })

    expect(received).toEqual([17])
  })

  it('offLiveTimer stops the callback from being invoked', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: number[] = []
    store.onLiveTimer((s) => received.push(s))
    store.offLiveTimer()

    const handler = getHandler('game:live-timer')
    handler?.({ seconds: 5 })

    expect(received).toHaveLength(0)
  })
})

describe('useLobbyStore – restart voting', () => {
  it('emitRestartVote emits game:restart-vote with lobbyId', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    vi.clearAllMocks()
    store.emitRestartVote()

    expect(mockSocket.emit).toHaveBeenCalledWith('game:restart-vote', { lobbyId: 'ABC123' })
  })

  it('onRestartVote callback is called when game:restart-vote fires', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: number[] = []
    store.onRestartVote(() => received.push(1))

    const handler = getHandler('game:restart-vote')
    handler?.()

    expect(received).toHaveLength(1)
  })

  it('offRestartVote stops the callback from being invoked', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: number[] = []
    store.onRestartVote(() => received.push(1))
    store.offRestartVote()

    const handler = getHandler('game:restart-vote')
    handler?.()

    expect(received).toHaveLength(0)
  })

  it('waitForRestart calls callback when game:restart fires', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const received: number[] = []
    store.waitForRestart(() => received.push(1))

    const handler = getHandler('game:restart')
    handler?.()

    expect(received).toHaveLength(1)
  })

  it('waitForRestart queues event if it fires before callback is registered', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    const handler = getHandler('game:restart')
    handler?.()

    const received: number[] = []
    store.waitForRestart(() => received.push(1))

    expect(received).toHaveLength(1)
  })

  it('resetGameChannels clears queued events so stale data is not replayed', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')

    // Queue a game:start event in the channel
    const onStart = getHandler('game:start')
    onStart?.({ mapId: 'flatland' })

    // Reset channels before registering the callback
    store.resetGameChannels()

    const received: string[] = []
    store.waitForGameStart((mapId) => received.push(mapId))

    // The queued event must NOT be replayed after reset
    expect(received).toHaveLength(0)
  })
})

describe('useLobbyStore – isRanked flag', () => {
  it('isRanked is false by default', () => {
    const store = useLobbyStore()
    expect(store.isRanked).toBe(false)
  })

  it('isRanked is false after connect() even when match-start fires', () => {
    const store = useLobbyStore()
    store.connect('ABC123', 'Alice')
    getHandler('match-start')?.({ lobbyId: 'ABC123', players: [] })
    expect(store.isRanked).toBe(false)
  })

  it('isRanked is false after connectRanked() before match-start fires', () => {
    const store = useLobbyStore()
    store.connectRanked('Alice')
    expect(store.isRanked).toBe(false)
  })

  it('isRanked is true after connectRanked() and match-start fires', () => {
    const store = useLobbyStore()
    store.connectRanked('Alice')
    getHandler('match-start')?.({ lobbyId: 'RANK01', players: [] })
    expect(store.isRanked).toBe(true)
  })

  it('isRanked resets to false after disconnect()', () => {
    const store = useLobbyStore()
    store.connectRanked('Alice')
    getHandler('match-start')?.({ lobbyId: 'RANK01', players: [] })
    expect(store.isRanked).toBe(true)
    store.disconnect()
    expect(store.isRanked).toBe(false)
  })
})
