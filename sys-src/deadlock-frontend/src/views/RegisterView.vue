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
      <div class="card-title">
        REGIS<span>TRIEREN</span>
      </div>

      <!-- Password mode (default) -->
      <template v-if="!passkeyMode">
        <form @submit.prevent="submit">
          <div class="field">
            <label
              class="field-label"
              for="reg-email"
            >E-Mail</label>
            <input
              id="reg-email"
              v-model="email"
              class="field-input"
              type="email"
              placeholder="name@example.com"
              autocomplete="email"
              required
            >
          </div>

          <div class="field">
            <label
              class="field-label"
              for="reg-username"
            >Benutzername</label>
            <input
              id="reg-username"
              v-model="username"
              class="field-input"
              placeholder="3–20 Zeichen, a-z 0-9 _ -"
              autocomplete="username"
              required
            >
          </div>

          <div class="field">
            <label
              class="field-label"
              for="reg-pw"
            >Passwort</label>
            <input
              id="reg-pw"
              v-model="password"
              class="field-input"
              type="password"
              placeholder="••••••••"
              autocomplete="new-password"
              :minlength="MIN_PASSWORD_LENGTH"
              aria-describedby="reg-pw-hint"
              required
            >
            <p
              id="reg-pw-hint"
              class="field-hint"
            >
              Mindestens {{ MIN_PASSWORD_LENGTH }} Zeichen.
            </p>
          </div>

          <div class="field">
            <label
              class="field-label"
              for="reg-pw2"
            >Passwort wiederholen</label>
            <input
              id="reg-pw2"
              v-model="passwordRepeat"
              class="field-input"
              type="password"
              placeholder="••••••••"
              autocomplete="new-password"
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
            :disabled="loading || !canSubmit"
          >
            {{ loading ? 'Wird registriert…' : 'Account erstellen →' }}
          </button>
        </form>

        <div class="or-divider">
          <span>oder</span>
        </div>

        <button
          class="passkey-btn"
          data-testid="passkey-register-btn"
          @click="passkeyMode = true"
        >
          Mit Passkey registrieren
          <span class="passkey-btn-label">Touch ID, Face ID oder Security Key — kein Passwort nötig</span>
        </button>
      </template>

      <!-- Passkey mode -->
      <template v-else>
        <div data-testid="passkey-mode-form">
          <div class="field">
            <label
              class="field-label"
              for="pk-email"
            >E-Mail</label>
            <input
              id="pk-email"
              v-model="email"
              class="field-input"
              type="email"
              placeholder="name@example.com"
              autocomplete="email"
              required
            >
          </div>

          <div class="field">
            <label
              class="field-label"
              for="pk-username"
            >Benutzername</label>
            <input
              id="pk-username"
              v-model="username"
              class="field-input"
              placeholder="3–20 Zeichen, a-z 0-9 _ -"
              autocomplete="username"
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
            :disabled="loading"
            @click="submitPasskey"
          >
            {{ loading ? 'Wird eingerichtet…' : 'Passkey einrichten →' }}
          </button>

          <button
            class="back-btn"
            data-testid="password-mode-btn"
            @click="passkeyMode = false"
          >
            ← Mit Passwort registrieren
          </button>
        </div>
      </template>

      <div class="card-footer">
        Bereits registriert?
        <RouterLink
          to="/login"
          class="card-link"
        >
          Anmelden
        </RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { validateRegisterForm, MIN_PASSWORD_LENGTH } from '@/utils/auth-validation';
import { startRegistration } from '@simplewebauthn/browser';
import { useAuthStore } from '@/stores/auth';

const email = ref('');
const username = ref('');
const password = ref('');
const passwordRepeat = ref('');
const error = ref('');
const loading = ref(false);
const passkeyMode = ref(false);
const router = useRouter();
const auth = useAuthStore();

const canSubmit = computed(
  () => validateRegisterForm(email.value, username.value, password.value, passwordRepeat.value).valid,
);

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

async function submitPasskey() {
  if (!email.value || !username.value) {
    error.value = 'Bitte E-Mail und Benutzername eingeben.';
    return;
  }

  error.value = '';
  loading.value = true;
  try {
    const beginRes = await fetch('/api/auth/passkey/register-new/begin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.value, username: username.value }),
    });
    if (beginRes.status === 409) { error.value = 'E-Mail oder Benutzername bereits vergeben.'; return; }
    if (!beginRes.ok) { error.value = 'Registrierung fehlgeschlagen. Bitte erneut versuchen.'; return; }

    const options = await beginRes.json();
    const credential = await startRegistration({ optionsJSON: options });

    const completeRes = await fetch('/api/auth/passkey/register-new/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ ...credential, email: email.value }),
    });
    if (!completeRes.ok) { error.value = 'Passkey-Registrierung fehlgeschlagen.'; return; }

    const user = await completeRes.json() as { id: string; username: string; email: string };
    auth.setUser(user);
    router.push('/');
  } catch (e) {
    if ((e as Error).name === 'NotAllowedError') {
      error.value = 'Abgebrochen. Bitte erneut versuchen.';
    } else {
      error.value = 'Fehler beim Einrichten des Passkeys.';
    }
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

.field-hint {
  font-family: 'Space Mono', monospace;
  font-size: 10px;
  color: var(--fg-dim);
  letter-spacing: 0.08em;
  margin-top: 6px;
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

.or-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 24px 0;
}
.or-divider::before, .or-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--fg-dim);
  opacity: 0.25;
}
.or-divider span {
  font-family: 'Space Mono', monospace;
  font-size: 10px;
  color: var(--fg-dim);
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.passkey-btn {
  width: 100%;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 14px 20px;
  border: 3px solid var(--violet);
  background: transparent;
  color: var(--violet);
  cursor: pointer;
  text-align: left;
  transition: background 0.12s, color 0.12s;
}
.passkey-btn:hover { background: var(--violet); color: var(--bg); }
.passkey-btn:hover .passkey-btn-label { color: rgba(44, 44, 42, 0.6); }

.passkey-btn-label {
  display: block;
  font-size: 11px;
  font-weight: 400;
  font-family: 'Space Mono', monospace;
  color: var(--fg-dim);
  letter-spacing: 0.1em;
  margin-top: 2px;
}

.back-btn {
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
.back-btn:hover { color: var(--fg); }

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
