import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { nextTick } from 'vue'

// Mock socket.io-client so the lobby store does not open a real connection
const mockSocket = {
  emit: vi.fn(),
  on: vi.fn(),
  disconnect: vi.fn(),
  id: 'test-socket',
}
vi.mock('socket.io-client', () => ({ io: vi.fn(() => mockSocket) }))

import MainMenuView from '@/views/MainMenuView.vue'
import { useLobbyStore } from '@/stores/lobby'
import { useAuthStore } from '@/stores/auth'

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: MainMenuView },
      { path: '/login', component: { template: '<div/>' } },
      { path: '/register', component: { template: '<div/>' } },
      { path: '/account', component: { template: '<div/>' } },
      { path: '/leaderboard', component: { template: '<div/>' } },
      { path: '/maps', component: { template: '<div/>' } },
      { path: '/editor', component: { template: '<div/>' } },
      { path: '/game', component: { template: '<div/>' } },
    ],
  })
}

async function mountMenu() {
  const router = makeRouter()
  await router.push('/')
  await router.isReady()
  const wrapper = mount(MainMenuView, { global: { plugins: [router] } })
  return wrapper
}

async function openMultiplayer(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('.btn-multi').trigger('click')
  await nextTick()
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  global.fetch = vi.fn()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('MainMenuView — multiplayer modal step transitions', () => {
  it('opens at the main step', async () => {
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    expect(wrapper.text()).toContain('Raum erstellen')
    expect(wrapper.text()).toContain('Räume suchen')
  })

  it('transitions from main to create step when "Create Room" is clicked', async () => {
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const createBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Raum erstellen'))
    await createBtn!.trigger('click')
    expect(wrapper.text()).toContain('Neuen Raum erstellen')
    expect(wrapper.find('input[placeholder="Raum#1"]').exists()).toBe(true)
  })

  it('transitions from main to search step when "Search Rooms" is clicked', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ lobbies: [] }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const searchBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Räume suchen'))
    await searchBtn!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Offene Räume')
  })

  it('returns from create step back to main step when "Back" is clicked', async () => {
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const createBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Raum erstellen'))
    await createBtn!.trigger('click')
    const backBtn = wrapper.findAll('.lobby-leave-btn').find(b => b.text().includes('Zurück'))
    await backBtn!.trigger('click')
    expect(wrapper.text()).toContain('Online 1v1')
  })
})

describe('MainMenuView — Ranglistenspiel (ranked queue)', () => {
  function findRankedButton(wrapper: ReturnType<typeof mount>) {
    return wrapper.findAll('.modal-action').find(b => b.text().includes('Ranglistenspiel'))
  }

  it('shows the Ranglistenspiel button in the multiplayer main step', async () => {
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    expect(findRankedButton(wrapper)).toBeTruthy()
  })

  it('redirects a logged-out player to /login and does not join the queue', async () => {
    const router = makeRouter()
    await router.push('/')
    await router.isReady()
    const wrapper = mount(MainMenuView, { global: { plugins: [router] } })
    await openMultiplayer(wrapper)

    await findRankedButton(wrapper)!.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/login')
    expect(mockSocket.emit).not.toHaveBeenCalled()
  })

  it('enters the ranked step and joins the queue when logged in', async () => {
    const wrapper = await mountMenu()
    const auth = useAuthStore()
    auth.setUser({ id: 'u1', username: 'Alice', email: 'a@b.c' })

    await openMultiplayer(wrapper)
    await findRankedButton(wrapper)!.trigger('click')
    await nextTick()

    expect(mockSocket.emit).toHaveBeenCalledWith('join-ranked-queue', { playerName: 'Alice' })
    expect(wrapper.text()).toContain('Suche Gegner')
  })

  it('leaves the queue when cancelling the ranked search', async () => {
    const wrapper = await mountMenu()
    const auth = useAuthStore()
    auth.setUser({ id: 'u1', username: 'Alice', email: 'a@b.c' })

    await openMultiplayer(wrapper)
    await findRankedButton(wrapper)!.trigger('click')
    await nextTick()

    const cancelBtn = wrapper.findAll('button').find(b => b.text().includes('Abbrechen'))
    await cancelBtn!.trigger('click')
    await nextTick()

    expect(mockSocket.emit).toHaveBeenCalledWith('leave-ranked-queue')
    expect(wrapper.text()).toContain('Online 1v1')
  })
})

describe('MainMenuView — createRoom()', () => {
  it('POSTs to /api/lobby with name and password', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ lobbyId: 'ABC123' }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const createBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Raum erstellen'))
    await createBtn!.trigger('click')

    await wrapper.find('input[placeholder="Raum#1"]').setValue('Lucas Room')
    await wrapper.find('input[type="password"]').setValue('s3cret')
    const submit = wrapper.findAll('.code-submit').find(b => b.text().includes('Raum erstellen'))
    await submit!.trigger('click')
    await flushPromises()

    const [url, init] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe('/api/lobby')
    expect(JSON.parse(init.body)).toEqual({ name: 'Lucas Room', password: 's3cret' })
  })

  it('connects the lobby store with the creator-supplied password', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ lobbyId: 'ABC123' }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const createBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Raum erstellen'))
    await createBtn!.trigger('click')
    await wrapper.find('input[type="password"]').setValue('s3cret')
    const submit = wrapper.findAll('.code-submit').find(b => b.text().includes('Raum erstellen'))
    await submit!.trigger('click')
    await flushPromises()

    // Lobby store must call join-lobby including the password the creator typed
    expect(mockSocket.emit).toHaveBeenCalledWith('join-lobby', expect.objectContaining({
      lobbyId: 'ABC123',
      password: 's3cret',
    }))
  })
})

describe('MainMenuView — joinRoomByCode()', () => {
  it('rejects a malformed code with a validation error and does not connect', async () => {
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)

    await wrapper.find('input.code-input').setValue('abc')
    const joinBtn = wrapper.findAll('.code-submit').find(b => b.text().includes('Raum beitreten'))
    await joinBtn!.trigger('click')
    await flushPromises()

    expect(mockSocket.emit).not.toHaveBeenCalled()
    expect(wrapper.find('.lobby-error-msg').exists()).toBe(true)
  })

  it('does not switch to the lobby step until the server confirms the join', async () => {
    // This is the fix for the silent-failure bug: joinRoomByCode must not
    // optimistically transition to the lobby step. The transition is driven
    // by the players-watcher once lobby-update arrives.
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'ABC123', name: 'Open Room', isPrivate: false, isFull: false, playerCount: 0, inProgress: false }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)

    await wrapper.find('input.code-input').setValue('ABC123')
    const joinBtn = wrapper.findAll('.code-submit').find(b => b.text().includes('Raum beitreten'))
    await joinBtn!.trigger('click')
    await flushPromises()

    expect(mockSocket.emit).toHaveBeenCalledWith('join-lobby', expect.objectContaining({
      lobbyId: 'ABC123',
    }))
    // While the server has not confirmed yet, stay on the main step (no room code display)
    expect(wrapper.text()).not.toContain('Warteraum')
  })

  it('shows an error and stays on the main step if the join fails', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'ABC123', name: 'Open Room', isPrivate: false, isFull: false, playerCount: 0, inProgress: false }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)

    await wrapper.find('input.code-input').setValue('ABC123')
    const joinBtn = wrapper.findAll('.code-submit').find(b => b.text().includes('Raum beitreten'))
    await joinBtn!.trigger('click')
    await flushPromises()

    // Simulate server rejecting the join after connect was attempted
    const store = useLobbyStore()
    store.error = 'Diese Lobby ist voll.'
    await nextTick()
    await nextTick()

    expect(wrapper.text()).not.toContain('Warteraum')
    expect(wrapper.find('.lobby-error-msg').exists()).toBe(true)
  })

  it('prompts for the password before connecting when the code points to a private room', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'PRV123', name: 'Secret', isPrivate: true, isFull: false, playerCount: 0, inProgress: false }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)

    await wrapper.find('input.code-input').setValue('PRV123')
    const joinBtn = wrapper.findAll('.code-submit').find(b => b.text().includes('Raum beitreten'))
    await joinBtn!.trigger('click')
    await flushPromises()

    // Password panel should be visible, socket connect should NOT have fired yet
    expect(wrapper.find('.password-panel').exists()).toBe(true)
    expect(mockSocket.emit).not.toHaveBeenCalled()
  })

  it('connects with the entered password after submitting the prompt for a private room', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'PRV123', name: 'Secret', isPrivate: true, isFull: false, playerCount: 0, inProgress: false }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)

    await wrapper.find('input.code-input').setValue('PRV123')
    const joinBtn = wrapper.findAll('.code-submit').find(b => b.text().includes('Raum beitreten'))
    await joinBtn!.trigger('click')
    await flushPromises()

    // Now submit the password from the prompt
    await wrapper.find('.password-panel input[type="password"]').setValue('s3cret')
    const submitBtn = wrapper.find('.password-panel .code-submit')
    await submitBtn.trigger('click')
    await flushPromises()

    expect(mockSocket.emit).toHaveBeenCalledWith('join-lobby', expect.objectContaining({
      lobbyId: 'PRV123',
      password: 's3cret',
    }))
  })

  it('shows an error and stays on the main step when the code points to a non-existent lobby', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: 'Lobby not found.' }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)

    await wrapper.find('input.code-input').setValue('ZZZ999')
    const joinBtn = wrapper.findAll('.code-submit').find(b => b.text().includes('Raum beitreten'))
    await joinBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).not.toContain('Warteraum')
    expect(wrapper.find('.lobby-error-msg').exists()).toBe(true)
    expect(mockSocket.emit).not.toHaveBeenCalled()
  })
})

describe('MainMenuView — room list rendering', () => {
  it('shows a public badge for public rooms', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        lobbies: [
          { id: 'PUB001', name: 'Public Room', playerCount: 1, isFull: false, isPrivate: false },
        ],
      }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const searchBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Räume suchen'))
    await searchBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.find('.badge-public').exists()).toBe(true)
    expect(wrapper.text()).toContain('Public Room')
  })

  it('shows a private badge for password-protected rooms', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        lobbies: [
          { id: 'PRV001', name: 'Secret Room', playerCount: 0, isFull: false, isPrivate: true },
        ],
      }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const searchBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Räume suchen'))
    await searchBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.find('.badge-private').exists()).toBe(true)
  })

  it('disables the join button for full rooms', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        lobbies: [
          { id: 'FUL001', name: 'Full Room', playerCount: 2, isFull: true, isPrivate: false },
        ],
      }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const searchBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Räume suchen'))
    await searchBtn!.trigger('click')
    await flushPromises()

    const joinBtn = wrapper.find('.room-join-btn')
    expect(joinBtn.attributes('disabled')).toBeDefined()
  })

  it('shows the "No open rooms found" hint when the list is empty', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ lobbies: [] }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const searchBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Räume suchen'))
    await searchBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Keine offenen Räume')
  })
})

describe('MainMenuView — password panel for private room from list', () => {
  it('opens the password panel when clicking Join on a private room (does not connect yet)', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        lobbies: [
          { id: 'PRV001', name: 'Secret Room', playerCount: 0, isFull: false, isPrivate: true },
        ],
      }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const searchBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Räume suchen'))
    await searchBtn!.trigger('click')
    await flushPromises()

    await wrapper.find('.room-join-btn').trigger('click')
    await nextTick()

    expect(wrapper.find('.password-panel').exists()).toBe(true)
    expect(mockSocket.emit).not.toHaveBeenCalled()
  })

  it('joins directly when clicking Join on a public room', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({
        lobbies: [
          { id: 'PUB001', name: 'Open Room', playerCount: 0, isFull: false, isPrivate: false },
        ],
      }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)
    const searchBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Räume suchen'))
    await searchBtn!.trigger('click')
    await flushPromises()

    await wrapper.find('.room-join-btn').trigger('click')
    await nextTick()

    expect(mockSocket.emit).toHaveBeenCalledWith('join-lobby', expect.objectContaining({
      lobbyId: 'PUB001',
    }))
  })
})

describe('MainMenuView — closeMultiModal()', () => {
  it('disconnects an in-flight join when the modal is closed before the server confirms', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'PUB001', name: 'Open Room', isPrivate: false, isFull: false, playerCount: 0, inProgress: false }),
    })
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)

    // Kick off a code-join — sets isJoining=true and emits join-lobby, but
    // stays on the 'main' step until lobby-update arrives.
    await wrapper.find('input.code-input').setValue('PUB001')
    const joinBtn = wrapper.findAll('.code-submit').find(b => b.text().includes('Raum beitreten'))
    await joinBtn!.trigger('click')
    await flushPromises()

    // User closes the modal before the server confirms — the socket must be
    // torn down so we don't end up silently joining a match after the modal closes.
    await wrapper.find('.modal-multi .modal-close').trigger('click')
    await nextTick()

    expect(mockSocket.disconnect).toHaveBeenCalled()
  })

  it('closes the modal and resets all form state', async () => {
    const wrapper = await mountMenu()
    await openMultiplayer(wrapper)

    // Navigate into create step and dirty the form
    const createBtn = wrapper.findAll('.modal-action-teal').find(b => b.text().includes('Raum erstellen'))
    await createBtn!.trigger('click')
    await wrapper.find('input[placeholder="Raum#1"]').setValue('Dirty Name')

    // Close via the X button
    await wrapper.find('.modal-close').trigger('click')
    await nextTick()

    // Reopen — form should be reset and back at main step
    await openMultiplayer(wrapper)
    expect(wrapper.text()).toContain('Raum erstellen')
    expect(wrapper.text()).toContain('Räume suchen')
  })
})
