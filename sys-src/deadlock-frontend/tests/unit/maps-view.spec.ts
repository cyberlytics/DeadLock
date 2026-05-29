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

describe('MapsView — custom maps section', () => {
  it('calls getMaps on mount', async () => {
    mount(MapsView)
    await flushPromises()
    expect(getMaps).toHaveBeenCalledOnce()
  })

  it('renders a dedicated "Eigene Karten" section heading', async () => {
    const wrapper = mount(MapsView)
    await flushPromises()
    expect(wrapper.text()).toContain('Eigene Karten')
  })

  it('shows the custom map title in the eigene-karten section', async () => {
    const wrapper = mount(MapsView)
    await flushPromises()
    expect(wrapper.find('[data-testid="custom-maps-section"]').text()).toContain('Meine Karte')
  })

  it('shows a placeholder when no custom maps exist', async () => {
    vi.mocked(getMaps).mockResolvedValue([])
    const wrapper = mount(MapsView)
    await flushPromises()
    expect(wrapper.find('[data-testid="custom-maps-empty"]').exists()).toBe(true)
  })

  it('shows a loading state while fetching', async () => {
    vi.mocked(getMaps).mockReturnValue(new Promise(() => {}))
    const wrapper = mount(MapsView)
    expect(wrapper.find('[data-testid="custom-maps-loading"]').exists()).toBe(true)
  })

  it('built-in tabs are still present alongside the custom section', async () => {
    const wrapper = mount(MapsView)
    await flushPromises()
    expect(wrapper.find('.tab-bar').exists()).toBe(true)
    expect(wrapper.find('[data-testid="custom-maps-section"]').exists()).toBe(true)
  })
})
