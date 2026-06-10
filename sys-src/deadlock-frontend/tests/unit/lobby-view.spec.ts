import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'

const mockSocket = {
  emit: vi.fn(),
  on: vi.fn(),
  disconnect: vi.fn(),
  id: 'test-socket',
}
vi.mock('socket.io-client', () => ({ io: vi.fn(() => mockSocket) }))

import LobbyView from '@/views/LobbyView.vue'

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div/>' } },
      { path: '/lobby/:id?', component: LobbyView },
    ],
  })
}

async function mountAtLobby(id: string) {
  const router = makeRouter()
  await router.push(`/lobby/${id}`)
  await router.isReady()
  return mount(LobbyView, { global: { plugins: [router] } })
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  global.fetch = vi.fn()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('LobbyView — public lobby via link', () => {
  it('connects directly when the link points to a public lobby', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'PUB001', name: 'Open Room', isPrivate: false, isFull: false, playerCount: 0, inProgress: false }),
    })
    await mountAtLobby('PUB001')
    await flushPromises()

    expect(mockSocket.emit).toHaveBeenCalledWith('join-lobby', expect.objectContaining({
      lobbyId: 'PUB001',
    }))
  })
})

describe('LobbyView — private lobby via link', () => {
  it('shows a password prompt instead of connecting when the link points to a private lobby', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'PRV001', name: 'Secret', isPrivate: true, isFull: false, playerCount: 0, inProgress: false }),
    })
    const wrapper = await mountAtLobby('PRV001')
    await flushPromises()

    expect(wrapper.find('[data-testid="lobby-password-prompt"]').exists()).toBe(true)
    expect(mockSocket.emit).not.toHaveBeenCalled()
  })

  it('connects with the entered password after submitting the prompt', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'PRV001', name: 'Secret', isPrivate: true, isFull: false, playerCount: 0, inProgress: false }),
    })
    const wrapper = await mountAtLobby('PRV001')
    await flushPromises()

    await wrapper.find('[data-testid="lobby-password-input"]').setValue('s3cret')
    await wrapper.find('[data-testid="lobby-password-submit"]').trigger('click')
    await flushPromises()

    expect(mockSocket.emit).toHaveBeenCalledWith('join-lobby', expect.objectContaining({
      lobbyId: 'PRV001',
      password: 's3cret',
    }))
  })
})

describe('LobbyView — lookup failure', () => {
  it('shows an error when the lobby does not exist', async () => {
    ;(global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: 'Lobby not found.' }),
    })
    const wrapper = await mountAtLobby('ZZZ999')
    await flushPromises()

    expect(wrapper.text()).toMatch(/nicht gefunden/i)
    expect(mockSocket.emit).not.toHaveBeenCalled()
  })
})
