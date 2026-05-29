import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MapsView from '@/views/MapsView.vue'

const customMap = {
  _id: 'abc123',
  title: 'Meine Karte',
  cols: 3,
  rows: 2,
  tiles: [3, 1, 0, 0, 1, 4],
}

vi.mock('@/api/maps-api', () => ({
  getMaps: vi.fn(),
  savedMapToTileMapData: vi.fn().mockReturnValue({
    width: 3, height: 2,
    tiles: [[0, 1, 0], [0, 1, 0]],
    startX: 0, startY: 0, goalX: 2, goalY: 1,
  }),
}))

import { getMaps } from '@/api/maps-api'

beforeEach(() => {
  vi.mocked(getMaps).mockResolvedValue([customMap])
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('MapsView — section tabs', () => {
  it('renders two section tabs: Vorgefertigte Karten and Eigene Karten', async () => {
    const wrapper = mount(MapsView)
    await flushPromises()
    const tabs = wrapper.findAll('[data-testid="section-tab"]')
    const labels = tabs.map(t => t.text())
    expect(labels.some(l => l.includes('Vorgefertigte'))).toBe(true)
    expect(labels.some(l => l.includes('Eigene'))).toBe(true)
  })

  it('shows built-in maps by default', async () => {
    const wrapper = mount(MapsView)
    await flushPromises()
    expect(wrapper.find('[data-testid="builtin-maps-section"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="custom-maps-section"]').exists()).toBe(false)
  })

  it('switches to eigene karten section when that tab is clicked', async () => {
    const wrapper = mount(MapsView)
    await flushPromises()
    const customTab = wrapper.findAll('[data-testid="section-tab"]').find(t => t.text().includes('Eigene'))
    await customTab!.trigger('click')
    expect(wrapper.find('[data-testid="custom-maps-section"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="builtin-maps-section"]').exists()).toBe(false)
  })
})

describe('MapsView — built-in maps', () => {
  it('renders built-in map cards in the vorgefertigte section', async () => {
    const wrapper = mount(MapsView)
    await flushPromises()
    const cards = wrapper.find('[data-testid="builtin-maps-section"]').findAll('.map-card-item')
    expect(cards.length).toBeGreaterThan(0)
  })

  it('shows the detail view when a built-in map card is clicked', async () => {
    const wrapper = mount(MapsView)
    await flushPromises()
    await wrapper.find('[data-testid="builtin-maps-section"] .map-card-item').trigger('click')
    expect(wrapper.find('[data-testid="map-detail"]').exists()).toBe(true)
  })
})

describe('MapsView — custom maps section', () => {
  it('calls getMaps on mount', async () => {
    mount(MapsView)
    await flushPromises()
    expect(getMaps).toHaveBeenCalledOnce()
  })

  it('shows the custom map title after switching to Eigene tab', async () => {
    const wrapper = mount(MapsView)
    await flushPromises()
    const customTab = wrapper.findAll('[data-testid="section-tab"]').find(t => t.text().includes('Eigene'))
    await customTab!.trigger('click')
    expect(wrapper.find('[data-testid="custom-maps-section"]').text()).toContain('Meine Karte')
  })

  it('shows a placeholder when no custom maps exist', async () => {
    vi.mocked(getMaps).mockResolvedValue([])
    const wrapper = mount(MapsView)
    await flushPromises()
    const customTab = wrapper.findAll('[data-testid="section-tab"]').find(t => t.text().includes('Eigene'))
    await customTab!.trigger('click')
    expect(wrapper.find('[data-testid="custom-maps-empty"]').exists()).toBe(true)
  })

  it('shows a loading state while fetching', async () => {
    vi.mocked(getMaps).mockReturnValue(new Promise(() => {}))
    const wrapper = mount(MapsView)
    const customTab = wrapper.findAll('[data-testid="section-tab"]').find(t => t.text().includes('Eigene'))
    await customTab!.trigger('click')
    expect(wrapper.find('[data-testid="custom-maps-loading"]').exists()).toBe(true)
  })
})
