import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import AccountView from '@/views/AccountView.vue'
import { useAuthStore } from '@/stores/auth'

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { template: '<div/>' } }, { path: '/passkey-setup', component: { template: '<div/>' } }, { path: '/2fa-setup', component: { template: '<div/>' } }, { path: '/account', component: AccountView }],
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('AccountView — username', () => {
  it('shows the logged-in username', () => {
    const router = makeRouter()
    const auth = useAuthStore()
    auth.setUser({ id: '1', username: 'testuser', email: 'test@example.com' })
    const wrapper = mount(AccountView, { global: { plugins: [router] } })
    expect(wrapper.find('[data-testid="account-username"]').text()).toBe('testuser')
  })

  it('shows empty string when no user is set', () => {
    const router = makeRouter()
    const wrapper = mount(AccountView, { global: { plugins: [router] } })
    expect(wrapper.find('[data-testid="account-username"]').text()).toBe('')
  })
})

describe('AccountView — passkey section', () => {
  it('renders a link to /passkey-setup', () => {
    const router = makeRouter()
    const wrapper = mount(AccountView, { global: { plugins: [router] } })
    const link = wrapper.find('[data-testid="passkey-setup-link"]')
    expect(link.exists()).toBe(true)
    expect(link.attributes('href')).toBe('/passkey-setup')
  })
})

describe('AccountView — 2FA section', () => {
  it('renders a link to /2fa-setup', () => {
    const router = makeRouter()
    const wrapper = mount(AccountView, { global: { plugins: [router] } })
    const link = wrapper.find('[data-testid="twofa-setup-link"]')
    expect(link.exists()).toBe(true)
    expect(link.attributes('href')).toBe('/2fa-setup')
  })
})
