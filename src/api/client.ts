// The browser's API client (contracts/api.md; research R10 retries, R12 simple requests).
// Every call is a POST with a text/plain JSON body and no custom headers, so the browser sends it
// without a CORS preflight. The device ID goes in the body, never in the URL.
import { clearDeviceId, loadDeviceId, saveDeviceId } from './device.ts'

export type ApiStatus = 'offline' | 'back'

/** A response the server refused on purpose (contracts/api.md "Errors"). Not retried. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}

export type ClientOptions = {
  baseUrl: string
  fetch?: (url: string, init: RequestInit) => Promise<Response>
  sleep?: (ms: number) => Promise<void>
  onStatus?: (status: ApiStatus) => void
  timeoutMs?: number
  /** Added to every request body: the test clock (App.tsx). */
  extra?: Record<string, unknown>
}

const BACKOFF = [1000, 2000, 4000, 8000]
const BACKOFF_MAX = 10_000

export function createClient(options: ClientOptions) {
  const doFetch = options.fetch ?? ((url, init) => globalThis.fetch(url, init))
  const sleep = options.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms)))
  const timeoutMs = options.timeoutMs ?? 8000
  let offline = false

  function report(status: ApiStatus) {
    options.onStatus?.(status)
  }

  /** POST until the server answers. Network errors, timeouts and 5xx retry forever with backoff. */
  async function post<T>(path: string, body: Record<string, unknown>): Promise<T> {
    const deviceId = loadDeviceId()
    const payload = JSON.stringify({ ...options.extra, ...(deviceId && { deviceId }), ...body })
    for (let attempt = 0; ; attempt++) {
      let res: Response | null = null
      try {
        res = await doFetch(`${options.baseUrl}${path}`, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: payload,
          signal: AbortSignal.timeout(timeoutMs),
        })
      } catch {
        res = null // network error or timeout
      }
      if (res && res.status < 500) {
        if (offline) {
          offline = false
          report('back')
        }
        const text = await res.text()
        const json = text ? (JSON.parse(text) as unknown) : null
        if (res.ok) return json as T
        const code = (json as { error?: string } | null)?.error ?? 'error'
        if (code === 'unknown-device') clearDeviceId()
        throw new ApiError(res.status, code)
      }
      if (res && res.status === 503) {
        const text = await res.text()
        const code = text ? ((JSON.parse(text) as { error?: string }).error ?? 'error') : 'error'
        if (code === 'daily-limit') throw new ApiError(503, code)
      }
      if (!offline) {
        offline = true
        report('offline')
      }
      await sleep(BACKOFF[attempt] ?? BACKOFF_MAX)
    }
  }

  return {
    post,
    /** Go on as the player a recovery code belongs to. The next session call loads them. */
    adopt: saveDeviceId,
    /** The one startup call. Stores whatever device ID the server returns. */
    async session<T extends { deviceId: string }>(): Promise<T> {
      const result = await post<T>('/v1/session', {})
      saveDeviceId(result.deviceId)
      return result
    },
  }
}

export type Client = ReturnType<typeof createClient>
