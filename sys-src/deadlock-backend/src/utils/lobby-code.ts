const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const CODE_LENGTH = 6
const MAX_ATTEMPTS = 10

export function generateLobbyCode(
  activeCodes: Set<string>,
  random: () => number = Math.random,
): string {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const code = Array.from({ length: CODE_LENGTH }, () =>
      CHARS[Math.floor(random() * CHARS.length)],
    ).join('')
    if (!activeCodes.has(code)) return code
  }
  throw new Error('Could not generate unique lobby code: code space exhausted')
}
