import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import RegisterView from '@/views/RegisterView.vue'

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<div/>' } }, { path: '/login', component: { template: '<div/>' } }, { path: '/register', component: RegisterView }],
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
  global.fetch = vi.fn()
})

describe('RegisterView — passkey option visibility', () => {
  it('renders a "Mit Passkey registrieren" button in the default mode', () => {
    const wrapper = mount(RegisterView, { global: { plugins: [makeRouter()] } })
    expect(wrapper.find('[data-testid="passkey-register-btn"]').exists()).toBe(true)
  })
})

describe('RegisterView — passkey mode', () => {
  it('switches to passkey mode when the passkey button is clicked', async () => {
    const wrapper = mount(RegisterView, { global: { plugins: [makeRouter()] } })
    await wrapper.find('[data-testid="passkey-register-btn"]').trigger('click')
    expect(wrapper.find('[data-testid="passkey-mode-form"]').exists()).toBe(true)
  })

  it('hides password fields in passkey mode', async () => {
    const wrapper = mount(RegisterView, { global: { plugins: [makeRouter()] } })
    await wrapper.find('[data-testid="passkey-register-btn"]').trigger('click')
    expect(wrapper.find('#reg-pw').exists()).toBe(false)
    expect(wrapper.find('#reg-pw2').exists()).toBe(false)
  })

  it('shows a back-to-password button in passkey mode', async () => {
    const wrapper = mount(RegisterView, { global: { plugins: [makeRouter()] } })
    await wrapper.find('[data-testid="passkey-register-btn"]').trigger('click')
    expect(wrapper.find('[data-testid="password-mode-btn"]').exists()).toBe(true)
  })

  it('returns to password mode when back button is clicked', async () => {
    const wrapper = mount(RegisterView, { global: { plugins: [makeRouter()] } })
    await wrapper.find('[data-testid="passkey-register-btn"]').trigger('click')
    await wrapper.find('[data-testid="password-mode-btn"]').trigger('click')
    expect(wrapper.find('#reg-pw').exists()).toBe(true)
    expect(wrapper.find('[data-testid="passkey-mode-form"]').exists()).toBe(false)
  })
})
