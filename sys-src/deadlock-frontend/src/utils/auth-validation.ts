export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/;

export interface ValidationResult {
  valid: boolean;
  error: string | null;
}

export function validateRegisterForm(
  email: string,
  username: string,
  password: string,
  passwordRepeat: string,
): ValidationResult {
  if (!EMAIL_RE.test(email)) return { valid: false, error: 'Ungültige E-Mail-Adresse.' };
  if (!USERNAME_RE.test(username)) return { valid: false, error: 'Benutzername: 3–20 Zeichen, nur a-z, 0-9, _ und -.' };
  if (!password) return { valid: false, error: 'Passwort darf nicht leer sein.' };
  if (password !== passwordRepeat) return { valid: false, error: 'Passwörter stimmen nicht überein.' };
  return { valid: true, error: null };
}
