import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import MatchHistoryView from '../../src/views/MatchHistoryView.vue'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: { template: '<div />' } },
    { path: '/history', component: MatchHistoryView },
  ],
})

function mockFetch(data: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    json: () => Promise.resolve(data),
  }))
}

const sampleMatches = [
  {
    id: '1', mapId: 'cavern', mode: 'online', result: 'win',
    roundsPlayed: 3, roundsWonAttacker: 2, roundsWonDefender: 1,
    durationSeconds: 120, flagged: false, createdAt: '2026-06-07T10:00:00Z',
  },
  {
    id: '2', mapId: 'maze', mode: 'local', result: 'loss',
    roundsPlayed: 3, roundsWonAttacker: 1, roundsWonDefender: 2,
    durationSeconds: 90, flagged: false, createdAt: '2026-06-06T10:00:00Z',
  },
]

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('MatchHistoryView — structure', () => {
  it('renders the "Matchhistorie" heading', async () => {
    mockFetch([])
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('h1').text()).toBe('Matchhistorie')
  })

  it('renders a back button', async () => {
    mockFetch([])
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('.back-btn').exists()).toBe(true)
  })

  it('renders a result filter', async () => {
    mockFetch([])
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('select').exists()).toBe(true)
  })
})

describe('MatchHistoryView — empty state', () => {
  it('shows "Noch keine Matches" when the API returns an empty array', async () => {
    mockFetch([])
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('Noch keine Matches')
  })
})

describe('MatchHistoryView — with matches', () => {
  it('renders one row per match', async () => {
    mockFetch(sampleMatches)
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.findAll('li.match-row')).toHaveLength(2)
  })

  it('displays the map name', async () => {
    mockFetch(sampleMatches)
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('cavern')
  })

  it('displays "Sieg" for online win', async () => {
    mockFetch(sampleMatches)
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('Sieg')
  })

  it('displays "Angreifer" badge for local win', async () => {
    mockFetch([{
      id: '3', mapId: 'cave', mode: 'local', result: 'win',
      roundsPlayed: 4, roundsWonAttacker: 4, roundsWonDefender: 0,
      durationSeconds: 180, flagged: false, createdAt: '2026-06-07T12:00:00Z',
    }])
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('.result-badge').text()).toBe('Angreifer')
  })

  it('displays "Verteidiger" badge for local loss', async () => {
    mockFetch([{
      id: '4', mapId: 'maze', mode: 'local', result: 'loss',
      roundsPlayed: 2, roundsWonAttacker: 0, roundsWonDefender: 1,
      durationSeconds: 60, flagged: false, createdAt: '2026-06-06T10:00:00Z',
    }])
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('.result-badge').text()).toBe('Verteidiger')
  })

  it('marks win rows with result--win class', async () => {
    mockFetch(sampleMatches)
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    const rows = wrapper.findAll('li.match-row')
    expect(rows[0].classes()).toContain('result--win')
  })

  it('marks loss rows with result--loss class', async () => {
    mockFetch(sampleMatches)
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    const rows = wrapper.findAll('li.match-row')
    expect(rows[1].classes()).toContain('result--loss')
  })

  it('displays the match mode', async () => {
    mockFetch(sampleMatches)
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('online')
  })
})

describe('MatchHistoryView — filter', () => {
  it('fetches with result=win when win filter is selected', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ json: () => Promise.resolve([]) })
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()

    const resultSelect = wrapper.find('.result-select')
    await resultSelect.setValue('win')
    await flushPromises()

    const lastUrl = fetchMock.mock.calls.at(-1)?.[0] as string
    expect(lastUrl).toContain('result=win')
  })

  it('renders a mode filter select', async () => {
    mockFetch([])
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('.mode-select').exists()).toBe(true)
  })

  it('fetches with mode=local when local mode filter is selected', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ json: () => Promise.resolve([]) })
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()

    const modeSelect = wrapper.find('.mode-select')
    await modeSelect.setValue('local')
    await flushPromises()

    const lastUrl = fetchMock.mock.calls.at(-1)?.[0] as string
    expect(lastUrl).toContain('mode=local')
  })
})

describe('MatchHistoryView — pagination', () => {
  it('hides "Mehr laden" when fewer than 20 matches are returned', async () => {
    mockFetch(sampleMatches)
    const wrapper = mount(MatchHistoryView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.find('.ghost-btn').exists()).toBe(false)
  })
})
