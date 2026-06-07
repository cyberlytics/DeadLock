import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import LeaderboardView from '../../src/views/LeaderboardView.vue'

// ── router stub ──────────────────────────────────────────────────────────────
const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }, { path: '/leaderboard', component: LeaderboardView }],
})

// ── fetch mock ───────────────────────────────────────────────────────────────
function mockFetch(data: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    json: () => Promise.resolve(data),
  }))
}

const sampleEntries = [
  { userId: '1', username: 'Alpha', elo: 1200, wins: 10, winRate: 0.65, totalMatches: 15 },
  { userId: '2', username: 'Beta',  elo: 1100, wins: 8,  winRate: 0.55, totalMatches: 14 },
  { userId: '3', username: 'Gamma', elo: 1050, wins: 6,  winRate: 0.50, totalMatches: 12 },
  { userId: '4', username: 'Delta', elo: 980,  wins: 4,  winRate: 0.40, totalMatches: 10 },
]

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('LeaderboardView — structure', () => {
  it('renders the "Rangliste" heading', async () => {
    mockFetch([])
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('h1').text()).toBe('Rangliste')
  })

  it('renders the Angreifer tab', async () => {
    mockFetch([])
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('Angreifer')
  })

  it('renders the Verteidiger tab', async () => {
    mockFetch([])
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('Verteidiger')
  })

  it('renders the back button', async () => {
    mockFetch([])
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('.back-btn').exists()).toBe(true)
  })

  it('renders Map and Modus filter selects', async () => {
    mockFetch([])
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    const selects = wrapper.findAll('select')
    expect(selects).toHaveLength(2)
  })
})

describe('LeaderboardView — empty state', () => {
  it('shows "Noch keine Einträge" when the API returns an empty array', async () => {
    mockFetch([])
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('Noch keine Einträge')
  })

  it('does not render any table rows when there are no entries', async () => {
    mockFetch([])
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.findAll('li.row')).toHaveLength(0)
  })
})

describe('LeaderboardView — with entries', () => {
  it('renders one row per entry', async () => {
    mockFetch(sampleEntries)
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.findAll('li.row')).toHaveLength(sampleEntries.length)
  })

  it('displays the username of the first entry', async () => {
    mockFetch(sampleEntries)
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('Alpha')
  })

  it('gives rank 1 the gold medal class', async () => {
    mockFetch(sampleEntries)
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    const firstBadge = wrapper.find('li.row .rank-badge')
    expect(firstBadge.classes()).toContain('is-gold')
  })

  it('gives rank 2 the silver medal class', async () => {
    mockFetch(sampleEntries)
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    const badges = wrapper.findAll('li.row .rank-badge')
    expect(badges[1].classes()).toContain('is-silver')
  })

  it('gives rank 3 the bronze medal class', async () => {
    mockFetch(sampleEntries)
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    const badges = wrapper.findAll('li.row .rank-badge')
    expect(badges[2].classes()).toContain('is-bronze')
  })

  it('rank 4 has no medal class', async () => {
    mockFetch(sampleEntries)
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    const badges = wrapper.findAll('li.row .rank-badge')
    expect(badges[3].classes()).not.toContain('is-gold')
    expect(badges[3].classes()).not.toContain('is-silver')
    expect(badges[3].classes()).not.toContain('is-bronze')
  })

  it('displays the winrate as a percentage', async () => {
    mockFetch(sampleEntries)
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('65%')
  })
})

describe('LeaderboardView — role tabs', () => {
  it('Angreifer tab is active by default', async () => {
    mockFetch([])
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    const attackerTab = wrapper.find('.role-tab--attacker')
    expect(attackerTab.classes()).toContain('is-active')
  })

  it('Verteidiger tab is not active by default', async () => {
    mockFetch([])
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    const defenderTab = wrapper.find('.role-tab--defender')
    expect(defenderTab.classes()).not.toContain('is-active')
  })

  it('clicking Verteidiger tab makes it active', async () => {
    mockFetch([])
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    await wrapper.find('.role-tab--defender').trigger('click')
    await flushPromises()
    expect(wrapper.find('.role-tab--defender').classes()).toContain('is-active')
    expect(wrapper.find('.role-tab--attacker').classes()).not.toContain('is-active')
  })

  it('switching to Verteidiger fetches with role=defender', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ json: () => Promise.resolve([]) })
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    await wrapper.find('.role-tab--defender').trigger('click')
    await flushPromises()
    const lastCall = fetchMock.mock.calls.at(-1)?.[0] as string
    expect(lastCall).toContain('role=defender')
  })
})

describe('LeaderboardView — pagination', () => {
  it('hides "Mehr laden" when fewer than 20 entries are returned', async () => {
    mockFetch(sampleEntries) // only 4 entries
    const wrapper = mount(LeaderboardView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('.ghost-btn').exists()).toBe(false)
  })
})
