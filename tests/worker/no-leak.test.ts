// Constitution Principle IV gate (contracts/api.md "No-leak rule"): before an answer locks, nothing
// the API sends can mark the right answer, including a Spain title's es-ES tag.
import { env } from 'cloudflare:workers'
import { describe, expect, test } from 'vitest'
import { newDevice, playClassic, playDaily, playSurvival, post } from './helpers.ts'

const FORBIDDEN_KEYS = ['movieId', 'correct', 'correctIdx', 'types', 'titles', 'difficulty']
const ANSWER_LANG = { en: 'es-MX', es: 'en-US' } as const

function scan(value: unknown, path = '$'): string[] {
  if (value === 'es-ES') return [`${path} = es-ES`]
  if (Array.isArray(value)) return value.flatMap((v, i) => scan(v, `${path}[${i}]`))
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => [
      ...(FORBIDDEN_KEYS.includes(k) ? [`${path}.${k}`] : []),
      ...scan(v, `${path}.${k}`),
    ])
  }
  return []
}

function checkQuestionView(q: any, lang: 'en' | 'es') {
  expect(Object.keys(q).sort()).toEqual(['choices', 'choicesLang', 'hintsLeft', 'hud', 'idx', 'mode', 'prompt', 'removed', 'roundId', 'total'])
  expect(Object.keys(q.prompt).sort()).toEqual(['genre', 'lang', 'title', 'year'])
  expect(Object.keys(q.hud).sort()).toEqual(['combo', 'lives', 'score'])
  expect(q.choices).toHaveLength(4)
  for (const c of q.choices) expect(typeof c).toBe('string')
  expect(q.choicesLang).toBe(ANSWER_LANG[lang])
  expect(scan(q)).toEqual([])
}

describe.each(['en', 'es'] as const)('starting in %s', (lang) => {
  test('every pre-lock response is a bare QuestionView with one answer-language tag', async () => {
    let spainShown = 0
    for (const seed of [11, 12, 13]) {
      const id = await newDevice()
      const played = await playClassic(id, lang, { seed })
      for (const q of played.questions) checkQuestionView(q, lang)
      // Session's current.question before the first answer of a fresh round.
      const { json: fresh } = await post('/v1/rounds', { deviceId: id, mode: 'classic', lang, seed })
      const s = await post('/v1/session', { deviceId: id })
      checkQuestionView(s.json.current.question, lang)
      expect(s.json.current.question).toEqual(fresh)
      // With a hint: only which titles are out (011 FR-003).
      const { json: hinted } = await post('/v1/rounds/hint', { deviceId: id, roundId: fresh.roundId, idx: 0 })
      checkQuestionView(hinted, lang)
      expect(hinted.removed).toHaveLength(2)

      const rows = (await env.DB.prepare('SELECT choices_json FROM round_question WHERE round_id = ?').bind(played.results.roundId).all<{ choices_json: string }>()).results
      spainShown += rows.filter((r) => (JSON.parse(r.choices_json) as { types: string[] }[]).some((c) => c.types.includes('spain'))).length
    }
    // The test means something only if Spain choices were actually shown.
    expect(spainShown).toBeGreaterThan(0)
  })

  test("daily questions are bare QuestionViews, and the start screen's status says nothing about the movies", async () => {
    const id = await newDevice()
    const now = '2029-05-01T16:00:00Z'
    const before = (await post('/v1/session', { deviceId: id, now })).json.me.daily
    expect(Object.keys(before).sort()).toEqual(['date', 'lang', 'nextAt', 'result', 'status', 'streak', 'unfinished'])
    const played = await playDaily(id, lang, { now })
    expect(played.questions).toHaveLength(5)
    for (const q of played.questions) checkQuestionView(q, lang)
    const after = (await post('/v1/session', { deviceId: id, now })).json.me.daily
    expect(Object.keys(after.result).sort()).toEqual(['correct', 'marks', 'score'])
  })

  test('Survival questions, dealt one at a time, are bare QuestionViews too', async () => {
    const id = await newDevice()
    const played = await playSurvival(id, lang, { seed: 11 }) // all 15 fixture movies
    for (const q of played.questions) checkQuestionView(q, lang)
    await post('/v1/rounds', { deviceId: id, mode: 'survival', lang })
    const s = await post('/v1/session', { deviceId: id })
    checkQuestionView(s.json.current.question, lang)
    const rows = (await env.DB.prepare('SELECT choices_json FROM round_question WHERE round_id = ?').bind(played.results.roundId).all<{ choices_json: string }>()).results
    expect(rows.some((r) => (JSON.parse(r.choices_json) as { types: string[] }[]).some((c) => c.types.includes('spain')))).toBe(true)
  })
})

test("after the lock, the reveal tags Spain's title es-ES (English start)", async () => {
  let found = false
  for (const seed of [11, 12, 13, 14, 15]) {
    const id = await newDevice()
    const { reveals } = await playClassic(id, 'en', { seed })
    for (const r of reveals) {
      const spain = r.choices.find((c: any) => c.types.includes('spain') && c.types.length === 1)
      if (spain) {
        expect(spain.lang).toBe('es-ES')
        found = true
      }
    }
  }
  expect(found).toBe(true)
})
