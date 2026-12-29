// Recovery codes (specs/007-recovery-code). No vowels, so no words; no characters that look alike.
const ALPHABET = '346789CDFHJKMNPQRTVWXY'
const LENGTH = 12

/** A new random code, without dashes. `bytes` must be a secure source. */
export function newCode(bytes: (n: number) => Uint8Array): string {
  const limit = 256 - (256 % ALPHABET.length) // bytes past it would favor some characters
  let code = ''
  while (code.length < LENGTH) {
    for (const b of bytes(LENGTH)) if (b < limit && code.length < LENGTH) code += ALPHABET[b % ALPHABET.length]
  }
  return code
}

/** What a player typed as a stored code, or null if it can't be one. */
export function cleanCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '')
  return code.length === LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null
}

/** The code as shown: XXXX-XXXX-XXXX. */
export function showCode(code: string): string {
  return code.replace(/(.{4})(?=.)/g, '$1-')
}
