// POST /v1/session, health, CORS, size cap and device checks (contracts/api.md).
import { SELF } from 'cloudflare:test'
import { describe, expect, test } from 'vitest'
import { newDevice, ORIGIN, post } from './helpers.ts'

describe('POST /v1/session', () => {
  test('with no deviceId: creates a device and returns progress and no round', async () => {
    const { status, json } = await post('/v1/session', {})
    expect(status).toBe(200)
    expect(json.deviceId).toMatch(/^[0-9a-f-]{36}$/)
    expect(json.me.level).toEqual({ level: 1, xp: 0, xpIntoLevel: 0, xpForNext: 100 })
    expect(json.me.best).toEqual({ classic: null, survival: null })
    expect(json.current).toEqual({})
  })

  test('a known deviceId returns the same device', async () => {
    const id = await newDevice()
    const { json } = await post('/v1/session', { deviceId: id })
    expect(json.deviceId).toBe(id)
  })

  test('an unknown deviceId gets a new device', async () => {
    const { json } = await post('/v1/session', { deviceId: '11111111-2222-4333-8444-555555555555' })
    expect(json.deviceId).not.toBe('11111111-2222-4333-8444-555555555555')
  })
})

describe('GET /v1/health', () => {
  test('reports the catalog size and config version', async () => {
    const res = await SELF.fetch('https://api.test/v1/health', { headers: { Origin: ORIGIN } })
    expect(res.status).toBe(200)
    const json = (await res.json()) as { ok: boolean; catalog: number; config: number }
    expect(json.ok).toBe(true)
    expect(json.catalog).toBeGreaterThanOrEqual(10)
    expect(json.config).toBe(10)
  })
})

describe('CORS and request limits', () => {
  test('the allowed origin gets Access-Control-Allow-Origin; others get none', async () => {
    expect((await post('/v1/session', {})).headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    const other = await post('/v1/session', {}, { origin: 'https://evil.example' })
    expect(other.headers.get('Access-Control-Allow-Origin')).toBeNull()
    const local = await post('/v1/session', {}, { origin: 'http://localhost:5173' })
    expect(local.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
  })

  test('a body over 2 KB gets 413', async () => {
    const { status, json } = await post('/v1/session', null, { raw: JSON.stringify({ pad: 'x'.repeat(2100) }) })
    expect(status).toBe(413)
    expect(json).toEqual({ error: 'too-large' })
  })

  test('a body that is not JSON gets 400', async () => {
    expect((await post('/v1/session', null, { raw: 'not json' })).status).toBe(400)
  })

  test('routes other than session and health need a known device', async () => {
    for (const path of ['/v1/rounds', '/v1/rounds/answer', '/v1/rounds/next', '/v1/me/announced', '/v1/reports']) {
      const { status, json } = await post(path, { deviceId: 'nope' })
      expect(status, path).toBe(401)
      expect(json, path).toEqual({ error: 'unknown-device' })
    }
  })

  test('unknown routes get 404', async () => {
    expect((await post('/v1/nothing', {})).status).toBe(404)
  })
})
