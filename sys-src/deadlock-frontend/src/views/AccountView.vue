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
        WAE · DeadLock · Konto
      </div>
      <div class="card-title">
        KONTO <span data-testid="account-username">{{ auth.user?.username ?? '' }}</span>
      </div>

      <div class="section">
        <div class="section-label">
          Passkey
        </div>
        <p class="section-hint">
          Touch ID, Face ID oder Security Key — anmelden ohne Passwort.
        </p>
        <RouterLink
          to="/passkey-setup"
          data-testid="passkey-setup-link"
          class="section-action"
        >
          Passkey verwalten →
          <span class="section-action-label">Einrichten oder weiteren Passkey hinzufügen</span>
        </RouterLink>
      </div>

      <div class="section">
        <div class="section-label">
          Zwei-Faktor-Auth
        </div>
        <p class="section-hint">
          TOTP mit Authenticator-App (Google Authenticator, Aegis, Authy).
        </p>
        <RouterLink
          to="/2fa-setup"
          data-testid="twofa-setup-link"
          class="section-action"
        >
          2FA verwalten →
          <span class="section-action-label">Einrichten oder neu konfigurieren</span>
        </RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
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
  max-width: 480px;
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
  margin-bottom: 40px;
  line-height: 1;
}
.card-title span { color: var(--violet); }

.section {
  margin-bottom: 28px;
  padding-bottom: 28px;
  border-bottom: 1px solid rgba(240, 237, 230, 0.1);
}
.section:last-child {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}

.section-label {
  font-family: 'Space Mono', monospace;
  font-size: 10px;
  color: var(--fg-dim);
  letter-spacing: 0.2em;
  text-transform: uppercase;
  margin-bottom: 6px;
}

.section-hint {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: var(--fg-dim);
  letter-spacing: 0.05em;
  margin-bottom: 16px;
  line-height: 1.6;
}

.section-action {
  display: block;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 14px 20px;
  border: 3px solid var(--violet);
  color: var(--violet);
  background: transparent;
  text-decoration: none;
  transition: background 0.12s, color 0.12s;
}
.section-action:hover { background: var(--violet); color: var(--bg); }
.section-action:hover .section-action-label { color: rgba(44, 44, 42, 0.6); }

.section-action-label {
  display: block;
  font-size: 11px;
  font-weight: 400;
  font-family: 'Space Mono', monospace;
  color: var(--fg-dim);
  letter-spacing: 0.1em;
  margin-top: 2px;
}

@keyframes slide-up {
  from { opacity: 0; transform: translateY(20px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-in { animation: slide-up 0.4s ease-out forwards; }
</style>
