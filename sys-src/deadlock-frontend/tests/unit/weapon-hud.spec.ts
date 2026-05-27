import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import WeaponHUD from '@/components/WeaponHUD.vue'
import { createWeaponState } from '@/game/defender/weapon-selection'

describe('WeaponHUD', () => {
  it('renders all three weapon categories', () => {
    const wrapper = mount(WeaponHUD, {
      props: { state: createWeaponState() },
    })
    expect(wrapper.findAll('[data-weapon]')).toHaveLength(3)
    expect(wrapper.text()).toContain('Pfeil')
    expect(wrapper.text()).toContain('Falle')
    expect(wrapper.text()).toContain('Block')
  })

  it('shows the inventory count of each weapon', () => {
    const wrapper = mount(WeaponHUD, {
      props: {
        state: {
          selected: 'arrow',
          inventory: { arrow: 4, trap: 2, obstacle: 1 },
        },
      },
    })
    const html = wrapper.html()
    expect(html).toContain('4')
    expect(html).toContain('2')
    expect(html).toContain('1')
  })

  it('marks the selected weapon as active', () => {
    const wrapper = mount(WeaponHUD, {
      props: {
        state: { selected: 'trap', inventory: { arrow: 5, trap: 3, obstacle: 2 } },
      },
    })
    const trap = wrapper.find('[data-weapon="trap"]')
    expect(trap.classes()).toContain('active')
    const arrow = wrapper.find('[data-weapon="arrow"]')
    expect(arrow.classes()).not.toContain('active')
  })

  it('emits "select" with the weapon kind when a button is clicked', async () => {
    const wrapper = mount(WeaponHUD, {
      props: { state: createWeaponState() },
    })
    await wrapper.find('[data-weapon="obstacle"]').trigger('click')
    expect(wrapper.emitted('select')).toBeTruthy()
    expect(wrapper.emitted('select')![0]).toEqual(['obstacle'])
  })

  it('marks a weapon with zero stock as exhausted', () => {
    const wrapper = mount(WeaponHUD, {
      props: {
        state: { selected: 'arrow', inventory: { arrow: 0, trap: 3, obstacle: 2 } },
      },
    })
    expect(wrapper.find('[data-weapon="arrow"]').classes()).toContain('empty')
  })
})
