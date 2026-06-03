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

      <!-- Already active -->
      <template v-if="step === 'already-active'">
        <div class="card-title">
          2FA <span>AKTIV</span>
        </div>
        <p class="hint success-hint">
          Zwei-Faktor-Authentifizierung ist bereits aktiv.<br>
          Du wirst bei jeder Anmeldung nach deinem Code gefragt.
        </p>
        <button
          class="submit-btn submit-btn--outline"
          @click="startResetup"
        >
          Neu einrichten →
        </button>
        <RouterLink
          to="/"
          class="back-step-btn"
        >
          ← Zurück zum Menü
        </RouterLink>
      </template>

      <!-- Step 1: QR code anzeigen -->
      <template v-else-if="step === 'show'">
        <div class="card-title">
          2FA <span>EINRICHTEN</span>
        </div>
        <p class="hint">
          Scanne den QR-Code mit deiner Authenticator-App<br>
          (z.B. Google Authenticator, Aegis, Authy).
        </p>

        <div
          v-if="loading"
          class="qr-placeholder"
        >
          Wird geladen…
        </div>
        <div
          v-else
          class="qr-wrap"
        >
          <img
            :src="qrDataUrl"
            alt="TOTP QR-Code"
            class="qr-img"
          >
        </div>

        <details class="secret-details">
          <summary class="secret-summary">
            Code manuell eingeben
          </summary>
          <code class="secret-code">{{ secret }}</code>
        </details>

        <button
          class="submit-btn"
          :disabled="loading"
          @click="step = 'verify'"
        >
          Code eingeben →
        </button>
      </template>

      <!-- Step 2: Code bestätigen -->
      <template v-else-if="step === 'verify'">
        <div class="card-title">
          CODE <span>BESTÄTIGEN</span>
        </div>
        <p class="hint">
          Gib jetzt den 6-stelligen Code aus der App ein,<br>
          um die Einrichtung abzuschließen.
        </p>
        <form @submit.prevent="confirmCode">
          <div class="field">
            <label
              class="field-label"
              for="confirm-code"
            >Authenticator-Code</label>
            <input
              id="confirm-code"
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
            :disabled="confirming"
          >
            {{ confirming ? 'Wird geprüft…' : '2FA aktivieren →' }}
          </button>
        </form>
        <button
          class="back-step-btn"
          @click="step = 'show'"
        >
          ← QR-Code erneut anzeigen
        </button>
      </template>

      <!-- Step 3: Erfolg -->
      <template v-else>
        <div class="card-title">
          2FA <span>AKTIV</span>
        </div>
        <p class="hint success-hint">
          Zwei-Faktor-Authentifizierung wurde erfolgreich aktiviert.<br>
          Bei der nächsten Anmeldung wirst du nach deinem Code gefragt.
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
import QRCode from 'qrcode';

const step = ref<'already-active' | 'show' | 'verify' | 'done'>('show');
const secret = ref('');
const qrDataUrl = ref('');
const totpCode = ref('');
const error = ref('');
const loading = ref(true);
const confirming = ref(false);

async function loadSetup() {
  loading.value = true;
  const res = await fetch('/api/auth/totp/setup', { method: 'POST', credentials: 'include' });
  if (!res.ok) { loading.value = false; return; }
  const data = await res.json() as { secret: string; otpauthUrl: string };
  secret.value = data.secret;
  qrDataUrl.value = await QRCode.toDataURL(data.otpauthUrl, { width: 200, margin: 2 });
  loading.value = false;
}

onMounted(async () => {
  const meRes = await fetch('/api/stats/me', { credentials: 'include' });
  if (meRes.ok) {
    const me = await meRes.json() as { totpEnabled: boolean };
    if (me.totpEnabled) { step.value = 'already-active'; return; }
  }
  await loadSetup();
});

async function startResetup() {
  step.value = 'show';
  await loadSetup();
}

async function confirmCode() {
  error.value = '';
  confirming.value = true;
  try {
    const res = await fetch('/api/auth/totp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ totpCode: totpCode.value }),
    });
    if (!res.ok) { error.value = 'Ungültiger Code. Bitte erneut versuchen.'; return; }
    step.value = 'done';
  } finally {
    confirming.value = false;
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
  max-width: 460px;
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
  font-size: 32px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 20px;
  line-height: 1;
}
.card-title span { color: var(--violet); }

.hint {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: var(--fg-dim);
  letter-spacing: 0.05em;
  margin-bottom: 28px;
  line-height: 1.7;
}

.success-hint { color: var(--teal); }

.qr-placeholder {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: var(--fg-dim);
  text-align: center;
  padding: 60px 0;
}

.qr-wrap {
  display: flex;
  justify-content: center;
  margin-bottom: 24px;
}

.qr-img {
  border: 3px solid var(--fg);
  image-rendering: pixelated;
}

.secret-details {
  margin-bottom: 28px;
}

.secret-summary {
  font-family: 'Space Mono', monospace;
  font-size: 10px;
  color: var(--fg-dim);
  letter-spacing: 0.15em;
  text-transform: uppercase;
  cursor: pointer;
  margin-bottom: 8px;
}

.secret-code {
  display: block;
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  color: var(--violet);
  letter-spacing: 0.2em;
  word-break: break-all;
  margin-top: 8px;
  padding: 12px;
  border: 2px solid var(--fg-dim);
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
  text-align: center;
  display: block;
  text-decoration: none;
}
.submit-btn:hover:not(:disabled) { background: transparent; color: var(--violet); }
.submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.submit-btn--outline { background: transparent; color: var(--violet); }
.submit-btn--outline:hover { background: var(--violet); color: var(--bg); }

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

@keyframes slide-up {
  from { opacity: 0; transform: translateY(20px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-in { animation: slide-up 0.4s ease-out forwards; }
</style>
