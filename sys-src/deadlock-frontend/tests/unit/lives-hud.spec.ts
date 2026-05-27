import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import LivesHUD from '@/components/LivesHUD.vue'

describe('LivesHUD', () => {
  it('renders one slot per total life', () => {
    const wrapper = mount(LivesHUD, { props: { remaining: 3, total: 3 } })
    expect(wrapper.findAll('[data-life]')).toHaveLength(3)
  })

  it('marks the first N slots as filled', () => {
    const wrapper = mount(LivesHUD, { props: { remaining: 2, total: 3 } })
    const slots = wrapper.findAll('[data-life]')
    expect(slots[0].classes()).toContain('filled')
    expect(slots[1].classes()).toContain('filled')
    expect(slots[2].classes()).not.toContain('filled')
  })

  it('renders zero filled slots when eliminated', () => {
    const wrapper = mount(LivesHUD, { props: { remaining: 0, total: 3 } })
    const filled = wrapper.findAll('[data-life].filled')
    expect(filled).toHaveLength(0)
  })

  it('clamps remaining above total (defensive)', () => {
    const wrapper = mount(LivesHUD, { props: { remaining: 99, total: 3 } })
    const filled = wrapper.findAll('[data-life].filled')
    expect(filled).toHaveLength(3)
  })
})
