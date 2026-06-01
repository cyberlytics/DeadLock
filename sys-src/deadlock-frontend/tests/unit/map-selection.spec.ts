import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MapSelection from '@/components/MapSelection.vue'

const customMap = {
  _id: 'abc123',
  title: 'My Custom Map',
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

vi.mock('@/assets/maps/flatland.json', () => ({ default: {
  width: 5, height: 5,
  tiles: Array(5).fill(Array(5).fill(0)),
  startX: 0, startY: 0, goalX: 4, goalY: 4,
}}))

import { getMaps } from '@/api/maps-api'

beforeEach(() => {
  vi.mocked(getMaps).mockResolvedValue([customMap])
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('MapSelection — custom maps from backend', () => {
  it('calls getMaps on mount', async () => {
    mount(MapSelection)
    await flushPromises()
    expect(getMaps).toHaveBeenCalledOnce()
  })

  it('renders a card for each custom map returned by the backend', async () => {
    const wrapper = mount(MapSelection)
    await flushPromises()
    const cards = wrapper.findAll('.map-card')
    const names = cards.map(c => c.find('.card-name').text())
    expect(names).toContain('MY CUSTOM MAP')
  })

  it('shows the flatland card alongside custom maps', async () => {
    const wrapper = mount(MapSelection)
    await flushPromises()
    const cards = wrapper.findAll('.map-card')
    const names = cards.map(c => c.find('.card-name').text())
    expect(names).toContain('FLATLAND')
    expect(names).toContain('MY CUSTOM MAP')
  })

  it('emits confirm with the backend _id when a custom map is selected and confirmed', async () => {
    const wrapper = mount(MapSelection)
    await flushPromises()
    const cards = wrapper.findAll('.map-card')
    const customCard = cards.find(c => c.find('.card-name').text() === 'MY CUSTOM MAP')
    await customCard!.trigger('click')
    await wrapper.find('.start-btn').trigger('click')
    expect(wrapper.emitted('confirm')?.[0]).toEqual(['abc123'])
  })

  it('shows a loading indicator while fetching', async () => {
    vi.mocked(getMaps).mockReturnValue(new Promise(() => {}))
    const wrapper = mount(MapSelection)
    expect(wrapper.find('[data-testid="maps-loading"]').exists()).toBe(true)
  })

  it('shows an error message when getMaps rejects', async () => {
    vi.mocked(getMaps).mockRejectedValue(new Error('NETWORK_ERROR'))
    const wrapper = mount(MapSelection)
    await flushPromises()
    expect(wrapper.find('[data-testid="maps-error"]').exists()).toBe(true)
  })
})
