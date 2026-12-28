// The browser's API client (research R10, R12; contracts/api.md "Errors").
import { beforeEach, describe, expect, test } from 'vitest'
import { ApiError, createClient, type ApiStatus } from '../../src/api/client.ts'
import { _resetMemory } from '../../src/storage/device.ts'
import { loadDeviceId, saveDeviceId } from '../../src/api/device.ts'

type Call = { url: string; init: RequestInit }

function harness(responses: Array<() => Response | Promise<Response>>) {
  const calls: Call[] = []
  const waits: number[] = []
  const statuses: ApiStatus[] = []
  let i = 0
  const client = createClient({
    baseUrl: 'https://api.test',
    fetch: async (url, init) => {
      calls.push({ url: String(url), init: init ?? {} })
      const next = responses[Math.min(i++, responses.length - 1)]
      return next()
    },
    sleep: async (ms) => {
      waits.push(ms)
    },
    onStatus: (s) => statuses.push(s),
  })
  return { client, calls, waits, statuses }
}

const ok = (body: unknown) => () => new Response(JSON.stringify(body), { status: 200 })
const fail = (status: number, error?: string) => () =>
  new Response(error ? JSON.stringify({ error }) : 'oops', { status })
const network = () => () => Promise.reject(new TypeError('Failed to fetch'))

beforeEach(() => _resetMemory())

describe('requests', () => {
  test('POST as a CORS simple request: text/plain body, no custom headers, no ID in the URL', async () => {
    saveDeviceId('dev-123456')
    const { client, calls } = harness([ok({ question: 1 })])
    await client.post('/v1/rounds', { mode: 'classic', lang: 'en' })
    const [{ url, init }] = calls
    expect(url).toBe('https://api.test/v1/rounds')
    expect(url).not.toContain('dev-123456')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'Content-Type': 'text/plain;charset=UTF-8' })
    expect(JSON.parse(String(init.body))).toEqual({ deviceId: 'dev-123456', mode: 'classic', lang: 'en' })
  })

  test('session stores the deviceId the server returns', async () => {
    const { client } = harness([ok({ deviceId: 'new-device-1', me: {}, current: {} })])
    await client.session()
    expect(loadDeviceId()).toBe('new-device-1')
  })
})

describe('retries', () => {
  test('network errors and 5xx retry with 1, 2, 4, 8 s, then every 10 s, and report offline then back', async () => {
    const { client, waits, statuses } = harness([
      network(),
      fail(500),
      network(),
      network(),
      network(),
      network(),
      ok({ fine: true }),
    ])
    await expect(client.post('/v1/rounds/next', {})).resolves.toEqual({ fine: true })
    expect(waits).toEqual([1000, 2000, 4000, 8000, 10000, 10000])
    expect(statuses).toEqual(['offline', 'back'])
  })

  test('daily-limit (503) and too-many-rounds (429) are not retried', async () => {
    const a = harness([fail(503, 'daily-limit')])
    await expect(a.client.post('/v1/rounds', {})).rejects.toMatchObject({ code: 'daily-limit', status: 503 })
    expect(a.waits).toEqual([])
    const b = harness([fail(429, 'too-many-rounds')])
    await expect(b.client.post('/v1/rounds', {})).rejects.toMatchObject({ code: 'too-many-rounds' })
    expect(b.waits).toEqual([])
  })

  test('a timeout counts as a network error', async () => {
    const { client, waits } = harness([
      () => Promise.reject(new DOMException('timed out', 'TimeoutError')),
      ok({ fine: true }),
    ])
    await expect(client.post('/v1/rounds/next', {})).resolves.toEqual({ fine: true })
    expect(waits).toEqual([1000])
  })
})

describe('unknown device', () => {
  test('401 clears the stored device so the next session makes a new one', async () => {
    saveDeviceId('stale-device')
    const { client } = harness([fail(401, 'unknown-device')])
    const err = await client.post('/v1/rounds', {}).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect((err as ApiError).code).toBe('unknown-device')
    expect(loadDeviceId()).toBeNull()
  })
})
