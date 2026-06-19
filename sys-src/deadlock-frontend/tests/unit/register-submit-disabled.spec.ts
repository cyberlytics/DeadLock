import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import RegisterView from '@/views/RegisterView.vue'
import { MIN_PASSWORD_LENGTH } from '@/utils/auth-validation'

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div/>' } },
      { path: '/login', component: { template: '<div/>' } },
      { path: '/register', component: RegisterView },
    ],
  })
}

const validPassword = 'a'.repeat(MIN_PASSWORD_LENGTH)

async function fillForm(
  wrapper: ReturnType<typeof mount>,
  fields: { email?: string; username?: string; password?: string; passwordRepeat?: string },
) {
  if (fields.email !== undefined) await wrapper.find('#reg-email').setValue(fields.email)
  if (fields.username !== undefined) await wrapper.find('#reg-username').setValue(fields.username)
  if (fields.password !== undefined) await wrapper.find('#reg-pw').setValue(fields.password)
  if (fields.passwordRepeat !== undefined) await wrapper.find('#reg-pw2').setValue(fields.passwordRepeat)
}

beforeEach(() => {
  setActivePinia(createPinia())
  global.fetch = vi.fn()
})

describe('RegisterView — submit button disabled state', () => {
  it('disables the submit button while the form is empty', () => {
    const wrapper = mount(RegisterView, { global: { plugins: [makeRouter()] } })
    expect(wrapper.find('.submit-btn').attributes('disabled')).toBeDefined()
  })

  it('keeps the submit button disabled when the password is too short', async () => {
    const wrapper = mount(RegisterView, { global: { plugins: [makeRouter()] } })
    const short = 'a'.repeat(MIN_PASSWORD_LENGTH - 1)
    await fillForm(wrapper, {
      email: 'user@example.com',
      username: 'user123',
      password: short,
      passwordRepeat: short,
    })
    expect(wrapper.find('.submit-btn').attributes('disabled')).toBeDefined()
  })

  it('keeps the submit button disabled when the passwords do not match', async () => {
    const wrapper = mount(RegisterView, { global: { plugins: [makeRouter()] } })
    await fillForm(wrapper, {
      email: 'user@example.com',
      username: 'user123',
      password: validPassword,
      passwordRepeat: validPassword + 'x',
    })
    expect(wrapper.find('.submit-btn').attributes('disabled')).toBeDefined()
  })

  it('enables the submit button once all requirements are satisfied', async () => {
    const wrapper = mount(RegisterView, { global: { plugins: [makeRouter()] } })
    await fillForm(wrapper, {
      email: 'user@example.com',
      username: 'user123',
      password: validPassword,
      passwordRepeat: validPassword,
    })
    expect(wrapper.find('.submit-btn').attributes('disabled')).toBeUndefined()
  })
})
