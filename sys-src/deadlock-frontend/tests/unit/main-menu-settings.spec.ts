import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { nextTick } from 'vue'

// Mock socket.io-client so the lobby store does not open a real connection
vi.mock('socket.io-client', () => ({
  io: vi.fn(() => ({ emit: vi.fn(), on: vi.fn(), disconnect: vi.fn(), id: 'test-socket' })),
}))

import MainMenuView from '@/views/MainMenuView.vue'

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
      { path: '/history', component: { template: '<div/>' } },
      { path: '/editor', component: { template: '<div/>' } },
      { path: '/game', component: { template: '<div/>' } },
    ],
  })
}

async function mountMenu() {
  const router = makeRouter()
  await router.push('/')
  await router.isReady()
  return mount(MainMenuView, { global: { plugins: [router] } })
}

function settingsOverlay(wrapper: Awaited<ReturnType<typeof mountMenu>>): HTMLElement {
  const modal = wrapper.find('.modal-settings').element
  return modal.closest('.modal-overlay') as HTMLElement
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  global.fetch = vi.fn()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('MainMenuView — settings window', () => {
  it('shows a Settings entry in the top bar, to the right of Sign In / Register', async () => {
    const wrapper = await mountMenu()
    const links = wrapper.findAll('.topbar-right .nav-link')
    const labels = links.map(l => l.text())
    expect(labels).toContain('Settings')
    // Settings sits last (to the right of the auth links)
    expect(labels[labels.length - 1]).toBe('Settings')
  })

  it('no longer renders the always-on floating tweaks panel', async () => {
    const wrapper = await mountMenu()
    expect(wrapper.find('.tweaks-panel').exists()).toBe(false)
  })

  it('keeps the settings window closed until it is opened', async () => {
    const wrapper = await mountMenu()
    expect(settingsOverlay(wrapper).classList.contains('open')).toBe(false)
  })

  it('opens the settings window with the tweaks when Settings is clicked', async () => {
    const wrapper = await mountMenu()
    const settings = wrapper.findAll('.topbar-right .nav-link').find(l => l.text() === 'Settings')!
    await settings.trigger('click')
    await nextTick()
    expect(settingsOverlay(wrapper).classList.contains('open')).toBe(true)
    expect(wrapper.text()).toContain('Scanlines')
    expect(wrapper.text()).toContain('Blob FX')
    expect(wrapper.text()).toContain('Musik-Lautstärke')
  })

  it('opens the settings window when the Escape key is pressed', async () => {
    const wrapper = await mountMenu()
    expect(settingsOverlay(wrapper).classList.contains('open')).toBe(false)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(settingsOverlay(wrapper).classList.contains('open')).toBe(true)
  })

  it('closes the settings window again when Escape is pressed while it is open', async () => {
    const wrapper = await mountMenu()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(settingsOverlay(wrapper).classList.contains('open')).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(settingsOverlay(wrapper).classList.contains('open')).toBe(false)
  })
})
