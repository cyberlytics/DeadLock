import { describe, it, expect } from '@jest/globals'
import emailCases from '../fixtures/email-cases.json'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

describe('Email validation', () => {
  it.each(emailCases.valid)('accepts valid email: %s', (email) => {
    expect(EMAIL_RE.test(email)).toBe(true)
  })

  it.each(emailCases.invalid)('rejects invalid email: %s', (email) => {
    expect(EMAIL_RE.test(email)).toBe(false)
  })
})
