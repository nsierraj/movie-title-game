import { describe, expect, test } from 'vitest'
import { cleanCode, INVITE_LENGTH, newCode, showCode } from '../../src/game/recovery.ts'

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))

describe('recovery codes', () => {
  test('an invite is shorter, and one is never taken for the other', () => {
    const invite = newCode(random, INVITE_LENGTH)
    expect(invite).toMatch(/^[346789CDFHJKMNPQRTVWXY]{8}$/)
    expect(cleanCode(showCode(invite), INVITE_LENGTH)).toBe(invite)
    expect(cleanCode(invite)).toBeNull()
    expect(cleanCode(newCode(random), INVITE_LENGTH)).toBeNull()
  })

  test('12 characters, no vowels or look-alikes, all of them used, no repeats', () => {
    const codes = Array.from({ length: 2000 }, () => newCode(random))
    for (const c of codes) expect(c).toMatch(/^[346789CDFHJKMNPQRTVWXY]{12}$/)
    expect(new Set(codes).size).toBe(2000)
    expect(new Set(codes.join('')).size).toBe(22)
  })

  test('skips bytes that would favor some characters', () => {
    const feed = [new Uint8Array(12).fill(255), new Uint8Array(12).fill(0)]
    expect(newCode(() => feed.shift()!)).toBe('3'.repeat(12))
  })

  test('shown in groups, and read back however it is typed', () => {
    const code = 'CDFH3467KMNP'
    expect(showCode(code)).toBe('CDFH-3467-KMNP')
    for (const typed of ['CDFH-3467-KMNP', 'cdfh3467kmnp', ' cdfh 3467 kmnp ', 'CDFH–3467–KMNP']) expect(cleanCode(typed)).toBe(code)
    for (const typed of ['', 'CDFH-3467', 'CDFH-3467-KMNPX', 'CDFH-3467-KMNA', 'CDFH-3467-KMNÑ']) expect(cleanCode(typed)).toBeNull()
  })
})
