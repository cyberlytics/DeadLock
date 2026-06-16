import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import PhaseTimerHUD from '@/components/PhaseTimerHUD.vue'

describe('PhaseTimerHUD', () => {
  it('renders seconds as M:SS', () => {
    const wrapper = mount(PhaseTimerHUD, { props: { seconds: 42 } })
    expect(wrapper.text()).toContain('0:42')
  })

  it('renders a full minute as 1:00', () => {
    const wrapper = mount(PhaseTimerHUD, { props: { seconds: 60 } })
    expect(wrapper.text()).toContain('1:00')
  })

  it('pads single-digit seconds with a leading zero', () => {
    const wrapper = mount(PhaseTimerHUD, { props: { seconds: 5 } })
    expect(wrapper.text()).toContain('0:05')
  })

  it('marks the timer critical at 10 seconds or below', () => {
    const wrapper = mount(PhaseTimerHUD, { props: { seconds: 10 } })
    expect(wrapper.find('[data-timer]').classes()).toContain('critical')
  })

  it('is not critical above 10 seconds', () => {
    const wrapper = mount(PhaseTimerHUD, { props: { seconds: 11 } })
    expect(wrapper.find('[data-timer]').classes()).not.toContain('critical')
  })
})
