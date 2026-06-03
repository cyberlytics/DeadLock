<template>
  <div class="page">
    <div class="bg-grid" />

    <RouterLink
      to="/"
      class="back-link"
    >
      ← Zurück
    </RouterLink>

    <div class="card animate-in">
      <div class="card-tag">
        WAE · DeadLock · Auth
      </div>

      <!-- Step 1: Username + Password -->
      <template v-if="step === 1">
        <div class="card-title">
          SIGN <span>IN</span>
        </div>
        <form @submit.prevent="submitPassword">
          <div class="field">
            <label
              class="field-label"
              for="login-ident"
            >Benutzername oder E-Mail</label>
            <input
              id="login-ident"
              v-model="usernameOrEmail"
              class="field-input"
              placeholder="name@example.com"
              autocomplete="username"
              required
            >
          </div>
          <div class="field">
            <label
              class="field-label"
              for="login-pw"
            >Passwort</label>
            <input
              id="login-pw"
              v-model="password"
              class="field-input"
              type="password"
              placeholder="••••••••"
              autocomplete="current-password"
              required
            >
          </div>
          <p
            v-if="error"
            class="error-msg"
          >
            {{ error }}
          </p>
          <button
            class="submit-btn"
            type="submit"
            :disabled="loading"
          >
            {{ loading ? 'Wird geprüft…' : 'Weiter →' }}
          </button>
        </form>
        <div class="divider">
          <span>oder</span>
        </div>
        <div class="passkey-wrap">
          <label
            class="field-label"
            for="pk-ident"
          >Benutzername oder E-Mail für Passkey</label>
          <input
            id="pk-ident"
            v-model="usernameOrEmail"
            class="field-input"
            placeholder="name@example.com"
            autocomplete="username"
          >
          <p
            v-if="passkeyError"
            class="error-msg"
          >
            {{ passkeyError }}
          </p>
          <button
            class="submit-btn submit-btn--passkey"
            :disabled="passkeyLoading"
            @click="loginWithPasskey"
          >
            {{ passkeyLoading ? 'Wird geprüft…' : 'Mit Passkey anmelden →' }}
          </button>
        </div>
        <div class="card-footer">
          Noch kein Account?
          <RouterLink
            to="/register"
            class="card-link"
          >
            Registrieren
          </RouterLink>
        </div>
      </template>

      <!-- Step 2: TOTP Code -->
      <template v-else>
        <div class="card-title">
          ZWEI-<span>FAKTOR</span>
        </div>
        <p class="totp-hint">
          Gib den 6-stelligen Code aus deiner Authenticator-App ein.
        </p>
        <form @submit.prevent="submitTotp">
          <div class="field">
            <label
              class="field-label"
              for="totp-code"
            >Authenticator-Code</label>
            <input
              id="totp-code"
              v-model="totpCode"
              class="field-input field-input--mono"
              type="text"
              inputmode="numeric"
              maxlength="6"
              placeholder="000 000"
              autocomplete="one-time-code"
              required
            >
          </div>
          <p
            v-if="error"
            class="error-msg"
          >
            {{ error }}
          </p>
          <button
            class="submit-btn"
            type="submit"
            :disabled="loading"
          >
            {{ loading ? 'Wird geprüft…' : 'Anmelden →' }}
          </button>
        </form>
        <button
          class="back-step-btn"
          @click="backToStep1"
        >
          ← Zurück zur Passwort-Eingabe
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { passkeyLogin } from '@/utils/passkey-auth';

const usernameOrEmail = ref('');
const password = ref('');
const totpCode = ref('');
const error = ref('');
const loading = ref(false);
const passkeyError = ref('');
const passkeyLoading = ref(false);
const step = ref<1 | 2>(1);
const router = useRouter();
const auth = useAuthStore();

async function submitPassword() {
  error.value = '';
  loading.value = true;
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ usernameOrEmail: usernameOrEmail.value, password: password.value }),
    });
    if (!res.ok) { error.value = 'Benutzername/E-Mail oder Passwort falsch.'; return; }
    const data = await res.json();
    if (data.requiresTotp) {
      step.value = 2;
    } else {
      auth.setUser(data);
      router.push('/');
    }
  } finally {
    loading.value = false;
  }
}

async function submitTotp() {
  error.value = '';
  loading.value = true;
  try {
    const res = await fetch('/api/auth/totp/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ totpCode: totpCode.value }),
    });
    if (!res.ok) { error.value = 'Ungültiger Code. Bitte erneut versuchen.'; return; }
    const data = await res.json();
    auth.setUser(data);
    router.push('/');
  } finally {
    loading.value = false;
  }
}

function backToStep1() {
  step.value = 1;
  totpCode.value = '';
  error.value = '';
}

async function loginWithPasskey() {
  if (!usernameOrEmail.value) {
    passkeyError.value = 'Bitte Benutzernamen oder E-Mail eingeben.';
    return;
  }
  passkeyError.value = '';
  passkeyLoading.value = true;
  try {
    const data = await passkeyLogin(usernameOrEmail.value);
    auth.setUser(data);
    router.push('/');
  } catch (e) {
    const name = (e as Error).name;
    if (name === 'NotAllowedError') {
      passkeyError.value = 'Abgebrochen. Bitte erneut versuchen.';
    } else {
      passkeyError.value = (e as Error).message || 'Passkey-Anmeldung fehlgeschlagen.';
    }
  } finally {
    passkeyLoading.value = false;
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
  border: 3px solid var(--violet);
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
  font-size: 36px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 36px;
  line-height: 1;
}
.card-title span { color: var(--violet); }

.totp-hint {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: var(--fg-dim);
  letter-spacing: 0.05em;
  margin-bottom: 28px;
  line-height: 1.6;
}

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
.field-input:focus { border-color: var(--violet); }
.field-input::placeholder { color: var(--fg-dim); opacity: 0.4; }
.field-input--mono {
  font-family: 'Space Mono', monospace;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.3em;
  text-align: center;
}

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
  border: 3px solid var(--violet);
  background: var(--violet);
  color: var(--bg);
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
}
.submit-btn:hover:not(:disabled) { background: transparent; color: var(--violet); }
.submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.submit-btn--passkey {
  border-color: var(--teal);
  background: var(--teal);
  margin-top: 12px;
}
.submit-btn--passkey:hover:not(:disabled) { background: transparent; color: var(--teal); }

.divider {
  display: flex; align-items: center; gap: 12px; margin: 24px 0 20px;
}
.divider::before, .divider::after {
  content: ''; flex: 1; height: 1px; background: var(--fg-dim); opacity: 0.25;
}
.divider span {
  font-family: 'Space Mono', monospace;
  font-size: 10px; color: var(--fg-dim);
  letter-spacing: 0.2em; text-transform: uppercase;
}

.passkey-wrap { margin-bottom: 4px; }

.back-step-btn {
  display: block;
  margin-top: 16px;
  width: 100%;
  font-family: 'Space Mono', monospace;
  font-size: 10px;
  color: var(--fg-dim);
  letter-spacing: 0.15em;
  text-transform: uppercase;
  background: none;
  border: none;
  cursor: pointer;
  text-align: center;
  transition: color 0.15s;
}
.back-step-btn:hover { color: var(--fg); }

.card-footer {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: var(--fg-dim);
  letter-spacing: 0.08em;
  margin-top: 28px;
  text-align: center;
}

.card-link {
  color: var(--violet);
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
