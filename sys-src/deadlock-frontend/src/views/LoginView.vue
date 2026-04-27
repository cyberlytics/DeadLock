<template>
  <form @submit.prevent="submit">
    <h2>Anmelden</h2>
    <input v-model="usernameOrEmail" placeholder="Benutzername oder E-Mail" required />
    <input v-model="password" type="password" placeholder="Passwort" required />
    <p v-if="error" class="error">{{ error }}</p>
    <button type="submit">Anmelden</button>
  </form>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const usernameOrEmail = ref('')
const password = ref('')
const error = ref('')
const router = useRouter()
const auth = useAuthStore()

async function submit() {
  try {
    await auth.login(usernameOrEmail.value, password.value)
    router.push('/')
  } catch {
    error.value = 'Anmeldung fehlgeschlagen.'
  }
}
</script>
