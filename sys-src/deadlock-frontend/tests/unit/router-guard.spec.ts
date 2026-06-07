import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import type { RouteLocationNormalized } from 'vue-router'
import { editorGuard } from '@/router/index'
import { useAuthStore } from '@/stores/auth'

function makeRoute(path: string): RouteLocationNormalized {
  return { path, fullPath: path, name: undefined, params: {}, query: {}, hash: '', matched: [], meta: {}, redirectedFrom: undefined } as unknown as RouteLocationNormalized
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('editorGuard — unauthenticated user', () => {
  it('redirects /editor to /login when not logged in', () => {
    const result = editorGuard(makeRoute('/editor'), makeRoute('/'))
    expect(result).toEqual({ path: '/login' })
  })

  it('redirects /playtest to /login when not logged in', () => {
    const result = editorGuard(makeRoute('/playtest'), makeRoute('/'))
    expect(result).toEqual({ path: '/login' })
  })

  it('redirects /history to /login when not logged in', () => {
    const result = editorGuard(makeRoute('/history'), makeRoute('/'))
    expect(result).toEqual({ path: '/login' })
  })

  it('does not redirect public routes when not logged in', () => {
    expect(editorGuard(makeRoute('/'), makeRoute('/'))).toBeUndefined()
    expect(editorGuard(makeRoute('/login'), makeRoute('/'))).toBeUndefined()
    expect(editorGuard(makeRoute('/register'), makeRoute('/'))).toBeUndefined()
    expect(editorGuard(makeRoute('/leaderboard'), makeRoute('/'))).toBeUndefined()
  })
})

describe('editorGuard — authenticated user', () => {
  beforeEach(() => {
    const auth = useAuthStore()
    auth.setUser({ id: '1', username: 'testuser', email: 'test@example.com' })
  })

  it('allows /editor when logged in', () => {
    const result = editorGuard(makeRoute('/editor'), makeRoute('/'))
    expect(result).toBeUndefined()
  })

  it('allows /playtest when logged in', () => {
    const result = editorGuard(makeRoute('/playtest'), makeRoute('/'))
    expect(result).toBeUndefined()
  })
})

describe('editorGuard — account route', () => {
  it('redirects /account to /login when not logged in', () => {
    const result = editorGuard(makeRoute('/account'), makeRoute('/'))
    expect(result).toEqual({ path: '/login' })
  })

  it('allows /account when logged in', () => {
    const auth = useAuthStore()
    auth.setUser({ id: '1', username: 'testuser', email: 'test@example.com' })
    const result = editorGuard(makeRoute('/account'), makeRoute('/'))
    expect(result).toBeUndefined()
  })
})
