import { describe, it, expect } from 'vitest';
import { validateRegisterForm } from '@/utils/auth-validation';

describe('validateRegisterForm — email', () => {
  it('rejects invalid email format', () => {
    const r = validateRegisterForm('not-an-email', 'user123', 'pass', 'pass');
    expect(r.valid).toBe(false);
    expect(r.error).toBeTruthy();
  });

  it('rejects email without domain', () => {
    const r = validateRegisterForm('user@', 'user123', 'pass', 'pass');
    expect(r.valid).toBe(false);
  });

  it('rejects email with spaces', () => {
    const r = validateRegisterForm('user @example.com', 'user123', 'pass', 'pass');
    expect(r.valid).toBe(false);
  });

  it('accepts a valid email', () => {
    const r = validateRegisterForm('user@example.com', 'user123', 'pass', 'pass');
    expect(r.valid).toBe(true);
  });
});

describe('validateRegisterForm — username', () => {
  it('rejects username shorter than 3 characters', () => {
    const r = validateRegisterForm('user@example.com', 'ab', 'pass', 'pass');
    expect(r.valid).toBe(false);
  });

  it('rejects username longer than 20 characters', () => {
    const r = validateRegisterForm('user@example.com', 'a'.repeat(21), 'pass', 'pass');
    expect(r.valid).toBe(false);
  });

  it('rejects username with spaces', () => {
    const r = validateRegisterForm('user@example.com', 'user name', 'pass', 'pass');
    expect(r.valid).toBe(false);
  });

  it('rejects username with special characters', () => {
    const r = validateRegisterForm('user@example.com', 'user!name', 'pass', 'pass');
    expect(r.valid).toBe(false);
  });

  it('accepts username with letters, digits, underscore and hyphen', () => {
    const r = validateRegisterForm('user@example.com', 'valid-user_1', 'pass', 'pass');
    expect(r.valid).toBe(true);
  });

  it('accepts 3-character username', () => {
    const r = validateRegisterForm('user@example.com', 'abc', 'pass', 'pass');
    expect(r.valid).toBe(true);
  });
});

describe('validateRegisterForm — password', () => {
  it('rejects empty password', () => {
    const r = validateRegisterForm('user@example.com', 'user123', '', '');
    expect(r.valid).toBe(false);
  });

  it('rejects password mismatch', () => {
    const r = validateRegisterForm('user@example.com', 'user123', 'abc123', 'abc456');
    expect(r.valid).toBe(false);
  });

  it('accepts matching passwords', () => {
    const r = validateRegisterForm('user@example.com', 'user123', 'secret', 'secret');
    expect(r.valid).toBe(true);
  });
});

describe('validateRegisterForm — valid input', () => {
  it('returns valid=true and error=null for all correct inputs', () => {
    const r = validateRegisterForm('user@example.com', 'user123', 'password', 'password');
    expect(r.valid).toBe(true);
    expect(r.error).toBeNull();
  });
});
