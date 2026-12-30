// Recovery codes (specs/007-recovery-code) and group invites (specs/010-family-groups). No vowels, so no words; no characters that look alike.
const ALPHABET = '346789CDFHJKMNPQRTVWXY'
const LENGTH = 12
export const INVITE_LENGTH = 8

/** A new random code, without dashes. `bytes` must be a secure source. */
export function newCode(bytes: (n: number) => Uint8Array, length = LENGTH): string {
  const limit = 256 - (256 % ALPHABET.length) // bytes past it would favor some characters
  let code = ''
  while (code.length < length) {
    for (const b of bytes(length)) if (b < limit && code.length < length) code += ALPHABET[b % ALPHABET.length]
  }
  return code
}

/** What a player typed as a stored code, or null if it can't be one. */
export function cleanCode(typed: string, length = LENGTH): string | null {
  const code = typed.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '')
  return code.length === length && [...code].every((c) => ALPHABET.includes(c)) ? code : null
}

/** The code as shown, in fours: XXXX-XXXX-XXXX. */
export function showCode(code: string): string {
  return code.replace(/(.{4})(?=.)/g, '$1-')
}
