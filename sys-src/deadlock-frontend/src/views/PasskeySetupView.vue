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
        WAE · DeadLock · Sicherheit
      </div>

      <!-- Loading -->
      <template v-if="status === 'loading'">
        <div class="card-title">
          PASS<span>KEY</span>
        </div>
        <p class="hint">
          Wird geladen…
        </p>
      </template>

      <!-- Already has passkeys -->
      <template v-else-if="status === 'has-keys'">
        <div class="card-title">
          PASSKEY <span>AKTIV</span>
        </div>
        <p class="hint success-hint">
          Du hast bereits {{ existingKeys.length }} Passkey{{ existingKeys.length > 1 ? 's' : '' }} registriert.
        </p>
        <div class="key-list">
          <div
            v-for="k in existingKeys"
            :key="k.id"
            class="key-item"
          >
            <span class="feature-dot" />
            <span class="key-name">{{ k.name }}</span>
            <span class="key-date">{{ new Date(k.createdAt).toLocaleDateString('de-DE') }}</span>
          </div>
        </div>
        <div
          class="field"
          style="margin-top: 24px;"
        >
          <label
            class="field-label"
            for="pk-name-extra"
          >Name für weiteren Passkey (optional)</label>
          <input
            id="pk-name-extra"
            v-model="keyName"
            class="field-input"
            placeholder="z.B. iPhone Face ID"
            maxlength="40"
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
          @click="register"
        >
          {{ loading ? 'Wird eingerichtet…' : 'Weiteren Passkey hinzufügen →' }}
        </button>
        <RouterLink
          to="/"
          class="back-home-link"
        >
          ← Zurück zum Menü
        </RouterLink>
      </template>

      <!-- Setup form -->
      <template v-else-if="status === 'idle'">
        <div class="card-title">
          PASS<span>KEY</span>
        </div>
        <p class="hint">
          Richte einen Passkey ein — melde dich künftig mit<br>
          Touch ID, Face ID oder einem Security Key an.
        </p>
        <div class="feature-list">
          <div class="feature-item">
            <span class="feature-dot" />Kein Passwort nötig
          </div>
          <div class="feature-item">
            <span class="feature-dot" />Phishing-sicher
          </div>
          <div class="feature-item">
            <span class="feature-dot" />Funktioniert mit Touch ID, Face ID, YubiKey
          </div>
        </div>
        <div class="field">
          <label
            class="field-label"
            for="pk-name"
          >Name für diesen Passkey (optional)</label>
          <input
            id="pk-name"
            v-model="keyName"
            class="field-input"
            placeholder="z.B. MacBook Touch ID"
            maxlength="40"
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
          @click="register"
        >
          {{ loading ? 'Wird eingerichtet…' : 'Passkey einrichten →' }}
        </button>
      </template>

      <!-- Done -->
      <template v-else>
        <div class="card-title">
          PASSKEY <span>AKTIV</span>
        </div>
        <p class="hint success-hint">
          Passkey wurde erfolgreich gespeichert.<br>
          Du kannst dich jetzt ohne Passwort anmelden.
        </p>
        <RouterLink
          to="/"
          class="submit-btn submit-btn--link"
        >
          Zurück zum Menü →
        </RouterLink>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { RouterLink } from 'vue-router';
import { startRegistration } from '@simplewebauthn/browser';

interface PasskeyInfo { id: string; name: string; createdAt: string; }

const keyName = ref('');
const error = ref('');
const loading = ref(false);
const status = ref<'loading' | 'idle' | 'has-keys' | 'done'>('loading');
const existingKeys = ref<PasskeyInfo[]>([]);

onMounted(async () => {
  const res = await fetch('/api/auth/passkey/credentials', { credentials: 'include' });
  if (res.ok) {
    const keys: PasskeyInfo[] = await res.json();
    existingKeys.value = keys;
    status.value = keys.length > 0 ? 'has-keys' : 'idle';
  } else {
    status.value = 'idle';
  }
});

async function register() {
  error.value = '';
  loading.value = true;
  try {
    const beginRes = await fetch('/api/auth/passkey/register/begin', {
      method: 'POST',
      credentials: 'include',
    });
    if (!beginRes.ok) { error.value = 'Fehler beim Starten der Registrierung.'; return; }
    const options = await beginRes.json();

    const credential = await startRegistration({ optionsJSON: options });

    const completeRes = await fetch('/api/auth/passkey/register/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ ...credential, name: keyName.value || 'Passkey' }),
    });
    if (!completeRes.ok) { error.value = 'Registrierung fehlgeschlagen. Bitte erneut versuchen.'; return; }

    const updated = await fetch('/api/auth/passkey/credentials', { credentials: 'include' });
    if (updated.ok) existingKeys.value = await updated.json();
    status.value = 'done';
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
  position: fixed; inset: 0; background: var(--bg);
  display: flex; align-items: center; justify-content: center;
}
.bg-grid {
  position: fixed; inset: 0; pointer-events: none; z-index: 0;
  background-image:
    linear-gradient(rgba(240,237,230,0.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(240,237,230,0.035) 1px, transparent 1px);
  background-size: 60px 60px;
}
.back-link {
  position: fixed; top: 24px; left: 32px; z-index: 20;
  font-family: 'Space Mono', monospace; font-size: 11px;
  color: var(--fg-dim); letter-spacing: 0.15em; text-transform: uppercase;
  text-decoration: none; transition: color 0.15s;
}
.back-link:hover { color: var(--fg); }
.card {
  position: relative; z-index: 1; background: var(--bg);
  border: 3px solid var(--fg); padding: 48px 48px 40px;
  width: 100%; max-width: 440px;
}
.card::after {
  content: ''; position: absolute; bottom: -8px; right: -8px;
  width: 100%; height: 100%; border: 3px solid var(--teal); z-index: -1;
}
.card-tag {
  font-family: 'Space Mono', monospace; font-size: 10px;
  color: var(--fg-dim); letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 16px;
}
.card-title {
  font-size: 36px; font-weight: 700;
  letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 20px; line-height: 1;
}
.card-title span { color: var(--teal); }
.hint {
  font-family: 'Space Mono', monospace; font-size: 11px;
  color: var(--fg-dim); letter-spacing: 0.05em; margin-bottom: 24px; line-height: 1.7;
}
.success-hint { color: var(--teal); }
.feature-list { margin-bottom: 28px; }
.feature-item {
  font-family: 'Space Mono', monospace; font-size: 11px;
  color: var(--fg-dim); letter-spacing: 0.08em;
  display: flex; align-items: center; gap: 10px; margin-bottom: 8px;
}
.feature-dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--teal); flex-shrink: 0;
}
.field { margin-bottom: 20px; }
.field-label {
  font-family: 'Space Mono', monospace; font-size: 10px;
  color: var(--fg-dim); letter-spacing: 0.18em; text-transform: uppercase;
  display: block; margin-bottom: 6px;
}
.field-input {
  width: 100%; font-family: 'Space Grotesk', sans-serif;
  font-size: 15px; font-weight: 500; background: transparent;
  border: 3px solid var(--fg-dim); color: var(--fg); padding: 11px 14px;
  outline: none; transition: border-color 0.15s;
}
.field-input:focus { border-color: var(--teal); }
.field-input::placeholder { color: var(--fg-dim); opacity: 0.4; }
.error-msg {
  font-family: 'Space Mono', monospace; font-size: 11px;
  color: var(--red); letter-spacing: 0.05em; margin-bottom: 16px;
}
.submit-btn {
  width: 100%; margin-top: 8px;
  font-family: 'Space Grotesk', sans-serif; font-size: 15px; font-weight: 700;
  letter-spacing: 0.14em; text-transform: uppercase; padding: 15px;
  border: 3px solid var(--teal); background: var(--teal); color: var(--bg);
  cursor: pointer; transition: background 0.12s, color 0.12s;
  text-align: center; display: block; text-decoration: none;
}
.submit-btn:hover:not(:disabled) { background: transparent; color: var(--teal); }
.submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.key-list { margin-bottom: 4px; }
.key-item {
  display: flex; align-items: center; gap: 10px;
  font-family: 'Space Mono', monospace; font-size: 11px;
  color: var(--fg-dim); letter-spacing: 0.08em; margin-bottom: 8px;
}
.key-name { flex: 1; color: var(--fg); }
.key-date { font-size: 10px; opacity: 0.5; }
.back-home-link {
  display: block; margin-top: 16px; text-align: center;
  font-family: 'Space Mono', monospace; font-size: 10px;
  color: var(--fg-dim); letter-spacing: 0.15em; text-transform: uppercase;
  text-decoration: none; transition: color 0.15s;
}
.back-home-link:hover { color: var(--fg); }
@keyframes slide-up {
  from { opacity: 0; transform: translateY(20px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-in { animation: slide-up 0.4s ease-out forwards; }
</style>
