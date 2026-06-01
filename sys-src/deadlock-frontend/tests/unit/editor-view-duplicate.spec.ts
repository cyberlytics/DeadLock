import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import EditorView from '@/views/EditorView.vue'

vi.mock('@/api/maps-api', () => ({
  getMaps: vi.fn(),
  saveMap: vi.fn().mockResolvedValue({ _id: 'x', title: 'T', cols: 30, rows: 20 }),
}))

import { getMaps } from '@/api/maps-api'

const testRouter = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', component: { template: '<div />' } },
    { path: '/editor', component: EditorView },
    { path: '/playtest', component: { template: '<div />' } },
  ],
})

function mountEditor() {
  return mount(EditorView, { global: { plugins: [testRouter] } })
}

const existingMaps = [
  { _id: 'abc', title: 'Meine Karte', cols: 30, rows: 20, tiles: [] },
]

beforeEach(() => {
  vi.mocked(getMaps).mockResolvedValue(existingMaps)
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('EditorView — duplicate title warning', () => {
  it('fetches existing maps on mount to enable duplicate detection', async () => {
    mountEditor()
    await flushPromises()
    expect(getMaps).toHaveBeenCalledOnce()
  })

  it('shows no warning when the title is unique', async () => {
    const wrapper = mountEditor()
    await flushPromises()
    await wrapper.find('.canvas-title-input').setValue('Einzigartige Karte')
    expect(wrapper.find('[data-testid="duplicate-title-warning"]').exists()).toBe(false)
  })

  it('shows a warning when the title matches an existing map name', async () => {
    const wrapper = mountEditor()
    await flushPromises()
    await wrapper.find('.canvas-title-input').setValue('Meine Karte')
    expect(wrapper.find('[data-testid="duplicate-title-warning"]').exists()).toBe(true)
  })

  it('is case-insensitive when comparing titles', async () => {
    const wrapper = mountEditor()
    await flushPromises()
    await wrapper.find('.canvas-title-input').setValue('MEINE KARTE')
    expect(wrapper.find('[data-testid="duplicate-title-warning"]').exists()).toBe(true)
  })

  it('hides the warning again when the title is changed to something unique', async () => {
    const wrapper = mountEditor()
    await flushPromises()
    await wrapper.find('.canvas-title-input').setValue('Meine Karte')
    await wrapper.find('.canvas-title-input').setValue('Neue Karte')
    expect(wrapper.find('[data-testid="duplicate-title-warning"]').exists()).toBe(false)
  })

  it('shows no warning when no existing maps are loaded', async () => {
    vi.mocked(getMaps).mockResolvedValue([])
    const wrapper = mountEditor()
    await flushPromises()
    await wrapper.find('.canvas-title-input').setValue('Meine Karte')
    expect(wrapper.find('[data-testid="duplicate-title-warning"]').exists()).toBe(false)
  })
})
