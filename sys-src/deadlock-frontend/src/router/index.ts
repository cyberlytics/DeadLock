import { createRouter, createWebHistory } from 'vue-router'
import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'
import MainMenuView from '@/views/MainMenuView.vue'
import { useAuthStore } from '@/stores/auth'

const PROTECTED_PATHS = ['/editor', '/playtest', '/account', '/history']

export function editorGuard(
  to: RouteLocationNormalized,
  _from: RouteLocationNormalized,
): RouteLocationRaw | undefined {
  if (PROTECTED_PATHS.includes(to.path)) {
    const auth = useAuthStore()
    if (!auth.isLoggedIn()) return { path: '/login' }
  }
  return undefined
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/',            component: MainMenuView },
    { path: '/game',        component: () => import('@/views/GameView.vue') },
    { path: '/lobby/:id?',  component: () => import('@/views/LobbyView.vue') },
    { path: '/leaderboard', component: () => import('@/views/LeaderboardView.vue') },
    { path: '/history',     component: () => import('@/views/MatchHistoryView.vue') },
    { path: '/maps',        component: () => import('@/views/MapsView.vue') },
    { path: '/editor',      component: () => import('@/views/EditorView.vue') },
    { path: '/playtest',    component: () => import('@/views/PlaytestView.vue') },
    { path: '/login',       component: () => import('@/views/LoginView.vue') },
    { path: '/register',    component: () => import('@/views/RegisterView.vue') },
    { path: '/2fa-setup',      component: () => import('@/views/TwoFactorSetupView.vue') },
    { path: '/passkey-setup',  component: () => import('@/views/PasskeySetupView.vue') },
    { path: '/account',        component: () => import('@/views/AccountView.vue') },
  ],
})

router.beforeEach(editorGuard)
