<template>
  <div class="menu">
    <h1>DeadLock</h1>
    <nav>
      <RouterLink to="/game?mode=single">Singleplayer</RouterLink>
      <RouterLink to="/game?mode=local">Lokales Match</RouterLink>
      <RouterLink to="/lobby">Online-Match</RouterLink>
      <RouterLink to="/leaderboard">Rangliste</RouterLink>
      <RouterLink v-if="!auth.isLoggedIn()" to="/login">Anmelden</RouterLink>
      <RouterLink v-if="!auth.isLoggedIn()" to="/register">Registrieren</RouterLink>
      <button v-else @click="auth.logout()">Abmelden</button>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
</script>
