<template>
  <div class="page">
    <div class="bg-grid"></div>

    <RouterLink to="/" class="back-link">← Zurück</RouterLink>

    <div class="card animate-in">
      <div class="card-tag">WAE · DeadLock · Auth</div>
      <div class="card-title">REGIS<span>TRIEREN</span></div>

      <form @submit.prevent="submit">
        <div class="field">
          <label class="field-label" for="reg-email">E-Mail</label>
          <input
            id="reg-email"
            v-model="email"
            class="field-input"
            type="email"
            placeholder="name@example.com"
            autocomplete="email"
            required
          />
        </div>

        <div class="field">
          <label class="field-label" for="reg-username">Benutzername</label>
          <input
            id="reg-username"
            v-model="username"
            class="field-input"
            placeholder="3–20 Zeichen, a-z 0-9 _ -"
            autocomplete="username"
            required
          />
        </div>

        <div class="field">
          <label class="field-label" for="reg-pw">Passwort</label>
          <input
            id="reg-pw"
            v-model="password"
            class="field-input"
            type="password"
            placeholder="••••••••"
            autocomplete="new-password"
            required
          />
        </div>

        <div class="field">
          <label class="field-label" for="reg-pw2">Passwort wiederholen</label>
          <input
            id="reg-pw2"
            v-model="passwordRepeat"
            class="field-input"
            type="password"
            placeholder="••••••••"
            autocomplete="new-password"
            required
          />
        </div>

        <p v-if="error" class="error-msg">{{ error }}</p>

        <button class="submit-btn" type="submit" :disabled="loading">
          {{ loading ? 'Wird registriert…' : 'Account erstellen →' }}
        </button>
      </form>

      <div class="card-footer">
        Bereits registriert?
        <RouterLink to="/login" class="card-link">Anmelden</RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { validateRegisterForm } from '@/utils/auth-validation';

const email = ref('');
const username = ref('');
const password = ref('');
const passwordRepeat = ref('');
const error = ref('');
const loading = ref(false);
const router = useRouter();

async function submit() {
  const result = validateRegisterForm(email.value, username.value, password.value, passwordRepeat.value);
  if (!result.valid) {
    error.value = result.error ?? '';
    return;
  }

  error.value = '';
  loading.value = true;
  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.value, username: username.value, password: password.value }),
    });
    if (res.status === 409) { error.value = 'E-Mail oder Benutzername bereits vergeben.'; return; }
    if (!res.ok) { error.value = 'Registrierung fehlgeschlagen. Bitte erneut versuchen.'; return; }
    router.push('/login');
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.page {
  position: fixed;
  inset: 0;
  background: var(--bg);
  display: flex;
  align-items: center;
  justify-content: center;
}

.bg-grid {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  background-image:
    linear-gradient(rgba(240, 237, 230, 0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240, 237, 230, 0.035) 1px, transparent 1px);
  background-size: 60px 60px;
}

.back-link {
  position: fixed;
  top: 24px;
  left: 32px;
  z-index: 20;
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: var(--fg-dim);
  letter-spacing: 0.15em;
  text-transform: uppercase;
  text-decoration: none;
  transition: color 0.15s;
}
.back-link:hover { color: var(--fg); }

.card {
  position: relative;
  z-index: 1;
  background: var(--bg);
  border: 3px solid var(--fg);
  padding: 48px 48px 40px;
  width: 100%;
  max-width: 440px;
}
.card::after {
  content: '';
  position: absolute;
  bottom: -8px;
  right: -8px;
  width: 100%;
  height: 100%;
  border: 3px solid var(--teal);
  z-index: -1;
}

.card-tag {
  font-family: 'Space Mono', monospace;
  font-size: 10px;
  color: var(--fg-dim);
  letter-spacing: 0.2em;
  text-transform: uppercase;
  margin-bottom: 16px;
}

.card-title {
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 36px;
  line-height: 1;
}
.card-title span { color: var(--teal); }

.field { margin-bottom: 20px; }

.field-label {
  font-family: 'Space Mono', monospace;
  font-size: 10px;
  color: var(--fg-dim);
  letter-spacing: 0.18em;
  text-transform: uppercase;
  display: block;
  margin-bottom: 6px;
}

.field-input {
  width: 100%;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
  font-weight: 500;
  background: transparent;
  border: 3px solid var(--fg-dim);
  color: var(--fg);
  padding: 11px 14px;
  outline: none;
  transition: border-color 0.15s;
}
.field-input:focus { border-color: var(--teal); }
.field-input::placeholder { color: var(--fg-dim); opacity: 0.4; }

.error-msg {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: var(--red);
  letter-spacing: 0.05em;
  margin-bottom: 16px;
}

.submit-btn {
  width: 100%;
  margin-top: 8px;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  padding: 15px;
  border: 3px solid var(--teal);
  background: var(--teal);
  color: var(--bg);
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
}
.submit-btn:hover:not(:disabled) { background: transparent; color: var(--teal); }
.submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.card-footer {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: var(--fg-dim);
  letter-spacing: 0.08em;
  margin-top: 28px;
  text-align: center;
}

.card-link {
  color: var(--teal);
  text-decoration: none;
  margin-left: 6px;
}
.card-link:hover { text-decoration: underline; }

@keyframes slide-up {
  from { opacity: 0; transform: translateY(20px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-in { animation: slide-up 0.4s ease-out forwards; }
</style>
