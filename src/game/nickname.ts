// Nickname rules (specs/004-leaderboards/research.md R5).
import type { GameConfig } from './types.ts'

/** Letters of Spanish, English and other European languages, digits, spaces and - . ' */
const ALLOWED = /^[A-Za-z0-9\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F .'-]+$/

/** Letters that don't split into a base letter and an accent. */
const PLAIN: Record<string, string> = { ø: 'o', ł: 'l', đ: 'd', ð: 'd', ħ: 'h', ı: 'i', ß: 'ss', æ: 'ae', œ: 'oe', þ: 'th' }

/** Lowercase, without accents. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[øłđðħıßæœþ]/g, (c) => PLAIN[c])
}

/** What makes two nicknames the same: no capitals, accents, spaces or punctuation. */
export function nicknameKey(name: string): string {
  return fold(name).replace(/[^a-z0-9]/g, '')
}

/** The nickname as it will be shown, or null if its length or characters aren't allowed. */
export const cleanNickname = (raw: string, { nickname }: Pick<GameConfig, 'nickname'>) => cleanName(raw, nickname)

/** The same rules with other lengths, for a group's name. */
export function cleanName(raw: string, limits: { minLength: number; maxLength: number }): string | null {
  const name = raw.normalize('NFKC').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim()
  if (name.length < limits.minLength || name.length > limits.maxLength) return null
  return ALLOWED.test(name) && nicknameKey(name) !== '' ? name : null
}
