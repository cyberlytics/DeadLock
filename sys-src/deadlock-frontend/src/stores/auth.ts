import { defineStore } from 'pinia'
import { ref } from 'vue'

interface User {
  id: string
  username: string
  email: string
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)

  const isLoggedIn = () => user.value !== null

  async function login(usernameOrEmail: string, password: string) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernameOrEmail, password }),
      credentials: 'include',
    })
    if (!res.ok) throw new Error('Login fehlgeschlagen')
    user.value = await res.json()
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    user.value = null
  }

  async function fetchMe() {
    const res = await fetch('/api/stats/me', { credentials: 'include' })
    if (res.ok) user.value = await res.json()
  }

  function setUser(data: User) {
    user.value = data
  }

  return { user, isLoggedIn, login, logout, fetchMe, setUser }
})
