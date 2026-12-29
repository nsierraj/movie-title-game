// The shared text has every part and can't give a movie away (specs/003-daily-challenge SC-005).
import { describe, expect, test } from 'vitest'
import { parse } from 'yaml'
import { normalize } from '../../src/game/normalize.ts'
import type { MovieRecord } from '../../src/game/types.ts'
import { shareText } from '../../src/ui/share.ts'
import { readRepoFile } from './helpers.ts'

const url = 'https://nsierraj.github.io/movie-title-game/'
const result = { date: '2026-12-28', score: 650, marks: [true, true, true, true, false] }

test('has the name, date, right out of 5, score, marks and link, in the interface language', () => {
  expect(shareText('en', result, url)).toBe(`That's Not What It's Called · Dec 28, 2026\n4/5 · 650 points\n✅✅✅✅❌\n${url}`)
  expect(shareText('es', result, url)).toBe(`That's Not What It's Called · 28 dic 2026\n4/5 · 650 puntos\n✅✅✅✅❌\n${url}`)
})

test('the date never shifts with the time zone', () => {
  expect(shareText('en', { ...result, date: '2027-01-01' }, url)).toContain('Jan 1, 2027')
})

describe('no title or choice of any movie is in it', () => {
  const movies = parse(readRepoFile('catalog/movies.yaml')) as MovieRecord[]
  const texts = (['en', 'es'] as const).map((lang) => ` ${normalize(shareText(lang, result, url))} `)
  test.each(movies.map((m) => [m.id, m] as const))('%s', (_id, m) => {
    const secrets = [...Object.values(m.titles), ...Object.values(m.startEn), ...Object.values(m.startEs), ...m.alsoValid.en, ...m.alsoValid.es]
    for (const secret of secrets) {
      if (secret) for (const text of texts) expect(text).not.toContain(` ${normalize(secret)} `)
    }
  })
})
