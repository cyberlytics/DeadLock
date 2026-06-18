import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PhaseHUD from '@/components/PhaseHUD.vue'

describe('PhaseHUD', () => {
  it('labels the attacker phase', () => {
    const wrapper = mount(PhaseHUD, { props: { phase: 'attacker' } })
    expect(wrapper.text()).toContain('Angreifer')
    expect(wrapper.text()).not.toContain('Verteidiger')
  })

  it('labels the defender phase', () => {
    const wrapper = mount(PhaseHUD, { props: { phase: 'defender' } })
    expect(wrapper.text()).toContain('Verteidiger')
  })

  it('renders no label during a phase transition', () => {
    const wrapper = mount(PhaseHUD, { props: { phase: 'transition' } })
    expect(wrapper.text()).not.toContain('Angreifer')
    expect(wrapper.text()).not.toContain('Verteidiger')
  })
})
