import { startAuthentication } from '@simplewebauthn/browser';
import type { AuthenticationResponseJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';

export interface PasskeyLoginResult {
  id: string;
  username: string;
  email: string;
}

type AuthenticateFn = (opts: { optionsJSON: PublicKeyCredentialRequestOptionsJSON }) => Promise<AuthenticationResponseJSON>;

export async function passkeyLogin(
  usernameOrEmail: string,
  authenticateFn: AuthenticateFn = startAuthentication,
): Promise<PasskeyLoginResult> {
  const beginRes = await fetch('/api/auth/passkey/login/begin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ usernameOrEmail }),
  });
  if (!beginRes.ok) {
    const err = await beginRes.json().catch(() => ({})) as { error?: string };
    throw new Error(err.error ?? 'Benutzer nicht gefunden.');
  }
  const options = await beginRes.json();

  const credential = await authenticateFn({ optionsJSON: options });

  const completeRes = await fetch('/api/auth/passkey/login/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ ...credential, usernameOrEmail }),
  });
  if (!completeRes.ok) {
    throw new Error('Passkey-Authentifizierung fehlgeschlagen.');
  }
  return completeRes.json() as Promise<PasskeyLoginResult>;
}
