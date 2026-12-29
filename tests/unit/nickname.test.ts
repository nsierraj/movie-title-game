import { describe, expect, test } from 'vitest'
import { cleanNickname, nicknameKey } from '../../src/game/nickname.ts'
import { loadConfig } from './helpers.ts'

const config = loadConfig()
const clean = (raw: string) => cleanNickname(raw, config)

describe('cleaning', () => {
  test('keeps accents and ñ, removes extra spaces, straightens apostrophes', () => {
    expect(clean('  Doña   Peña ')).toBe('Doña Peña')
    expect(clean('O’Brien')).toBe("O'Brien")
    expect(clean('Jose\u0301')).toBe('José')
  })
  test('length limits come from config', () => {
    const { minLength, maxLength } = config.nickname
    expect([minLength, maxLength]).toEqual([2, 15])
    expect(clean('a'.repeat(minLength))).not.toBeNull()
    expect(clean('a'.repeat(minLength - 1))).toBeNull()
    expect(clean('a'.repeat(maxLength))).not.toBeNull()
    expect(clean('a'.repeat(maxLength + 1))).toBeNull()
  })
  test('rejects emoji, markup, other alphabets, invisible characters and bare punctuation', () => {
    for (const raw of ['Ana 😀', '<b>Ana</b>', 'Аna', 'An\u200Ba', 'Ana_1', '...', '--', '', '   ']) expect(clean(raw), raw).toBeNull()
  })
})

test('nicknames that differ only in capitals, accents, spacing or punctuation are the same', () => {
  const same = ['José Peña', 'jose pena', 'JOSE-PENA', 'Jose.Pena', 'josépeña']
  expect(new Set(same.map(nicknameKey)).size).toBe(1)
  expect(nicknameKey('Ana')).not.toBe(nicknameKey('Ana2'))
})
