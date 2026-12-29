// Request helpers for the Worker tests. Every call is a CORS simple request (research R12).
import { SELF } from 'cloudflare:test'

export const ORIGIN = 'https://nsierraj.github.io'

export async function post<T = any>(
  path: string,
  body: unknown,
  init: { origin?: string; raw?: string } = {},
): Promise<{ status: number; json: T; headers: Headers }> {
  const res = await SELF.fetch(`https://api.test${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8', Origin: init.origin ?? ORIGIN },
    body: init.raw ?? JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, json: (text ? JSON.parse(text) : null) as T, headers: res.headers }
}

export async function newDevice(): Promise<string> {
  const { json } = await post<{ deviceId: string }>('/v1/session', {})
  return json.deviceId
}

import { env } from 'cloudflare:workers'

/** Test-only peek at the stored question, to know the right answer. Never available to a browser. */
export async function correctIdx(roundId: string, idx: number): Promise<number> {
  const row = await env.DB.prepare('SELECT choices_json FROM round_question WHERE round_id = ? AND idx = ?')
    .bind(roundId, idx)
    .first<{ choices_json: string }>()
  const choices = JSON.parse(row!.choices_json) as { correct: boolean }[]
  return choices.findIndex((c) => c.correct)
}

export type Played = { responses: unknown[]; questions: any[]; reveals: any[]; results: any }

type PlayOptions = { filter?: unknown; now?: string; seed?: number; pick?: (idx: number, correct: number) => number }

export const playClassic = (deviceId: string, lang: 'en' | 'es', opts: PlayOptions = {}) => playRound('classic', deviceId, lang, opts)
export const playSurvival = (deviceId: string, lang: 'en' | 'es', opts: PlayOptions = {}) => playRound('survival', deviceId, lang, opts)

/** Play a whole round. `pick` chooses per question: right, wrong, or a fixed index. */
async function playRound(mode: 'classic' | 'survival', deviceId: string, lang: 'en' | 'es', opts: PlayOptions): Promise<Played> {
  const pick = opts.pick ?? ((_i, c) => c)
  const start = await post('/v1/rounds', { deviceId, mode, lang, seed: opts.seed, now: opts.now, filter: opts.filter })
  if (start.status !== 200) throw new Error(`start failed: ${start.status} ${JSON.stringify(start.json)}`)
  const out: Played = { responses: [start.json], questions: [start.json], reveals: [], results: null }
  let q = start.json
  for (;;) {
    const c = await correctIdx(q.roundId, q.idx)
    const a = await post('/v1/rounds/answer', { deviceId, roundId: q.roundId, idx: q.idx, choice: pick(q.idx, c), now: opts.now })
    out.reveals.push(a.json)
    const n = await post('/v1/rounds/next', { deviceId, roundId: q.roundId, idx: q.idx, now: opts.now })
    out.responses.push(n.json)
    if (n.json.results) {
      out.results = n.json.results
      return out
    }
    q = n.json.question
    out.questions.push(q)
  }
}

type DailyOptions = { now?: string; seed?: number; pick?: (idx: number, correct: number) => number }

export const today = async (deviceId: string, now?: string): Promise<string> =>
  (await post('/v1/session', { deviceId, now })).json.me.daily.date

/** Start or go on with a daily and play it to the end, all at one moment. */
export async function playDaily(deviceId: string, lang: 'en' | 'es', { now, seed, pick = (_i, c) => c }: DailyOptions = {}): Promise<Played> {
  const start = await post('/v1/daily', { deviceId, date: await today(deviceId, now), lang, now, seed })
  if (start.status !== 200) throw new Error(`daily failed: ${start.status} ${JSON.stringify(start.json)}`)
  let q = start.json.question
  const out: Played = { responses: [start.json], questions: [q], reveals: [], results: null }
  for (;;) {
    const c = await correctIdx(q.roundId, q.idx)
    const at = { deviceId, now, roundId: q.roundId, idx: q.idx }
    out.reveals.push((await post('/v1/rounds/answer', { ...at, choice: pick(q.idx, c) })).json)
    const n = await post('/v1/rounds/next', at)
    out.responses.push(n.json)
    if (n.json.results) return { ...out, results: n.json.results }
    q = n.json.question
    out.questions.push(q)
  }
}

export const wrongOf = (correct: number) => (correct + 1) % 4
