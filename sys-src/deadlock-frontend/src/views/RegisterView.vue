<template>
  <form @submit.prevent="submit">
    <h2>Registrieren</h2>
    <input v-model="email" type="email" placeholder="E-Mail" required />
    <input v-model="username" placeholder="Benutzername (3–20 Zeichen)" required />
    <input v-model="password" type="password" placeholder="Passwort" required />
    <input v-model="passwordRepeat" type="password" placeholder="Passwort wiederholen" required />
    <p v-if="error" class="error">{{ error }}</p>
    <button type="submit">Registrieren</button>
  </form>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

const email = ref('')
const username = ref('')
const password = ref('')
const passwordRepeat = ref('')
const error = ref('')
const router = useRouter()

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/

async function submit() {
  if (!EMAIL_RE.test(email.value)) { error.value = 'Ungültige E-Mail.'; return }
  if (!USERNAME_RE.test(username.value)) { error.value = 'Benutzername: 3–20 Zeichen, nur a-z 0-9 _ -.'; return }
  if (password.value !== passwordRepeat.value) { error.value = 'Passwörter stimmen nicht überein.'; return }

  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.value, username: username.value, password: password.value }),
  })
  if (res.status === 409) { error.value = 'E-Mail oder Benutzername bereits vergeben.'; return }
  if (!res.ok) { error.value = 'Registrierung fehlgeschlagen.'; return }
  router.push('/login')
}
</script>
