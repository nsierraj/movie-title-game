// The game API (specs/002-progression-survival/contracts/api.md).
// Every call but /v1/health is a CORS simple request: POST, text/plain JSON body, no custom headers.
import { ApiError, makeCtx, testClock, type Ctx } from './context.ts'
import { DailyLimit, type Env } from './db.ts'
import { viewBoard } from './routes/board.ts'
import { startDaily } from './routes/daily.ts'
import { createGroup, deleteGroup, joinGroup, leaveGroup, removeMember, renameGroup, replaceInvite, viewGroup, viewInvite, viewMember } from './routes/groups.ts'
import { announced } from './routes/me.ts'
import { missedList } from './routes/missed.ts'
import { leaveBoards, setNickname, setPublic, shareProgress } from './routes/nickname.ts'
import { applyCode, recoveryCode } from './routes/recovery.ts'
import { report } from './routes/reports.ts'
import { answerQuestion, nextQuestion, startRound, useHint, resumeSaved } from './routes/rounds.ts'
import { session } from './routes/session.ts'

const MAX_BODY = 2048
const PROD_ORIGIN = 'https://nsierraj.github.io'

function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null
  if (origin === PROD_ORIGIN) return origin
  return /^http:\/\/localhost(:\d+)?$/.test(origin) ? origin : null
}

function json(status: number, body: unknown, origin: string | null): Response {
  const headers: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin
    headers['Vary'] = 'Origin'
  }
  return new Response(JSON.stringify(body), { status, headers })
}

type Handler = (ctx: Ctx, deviceId: string, body: Record<string, unknown>) => Promise<unknown>

const deviceRoutes: Record<string, Handler> = {
  '/v1/board': viewBoard,
  '/v1/daily': startDaily,
  '/v1/groups/create': createGroup,
  '/v1/groups/delete': deleteGroup,
  '/v1/groups/invite': viewInvite,
  '/v1/groups/join': joinGroup,
  '/v1/groups/leave': leaveGroup,
  '/v1/groups/member': viewMember,
  '/v1/groups/remove': removeMember,
  '/v1/groups/rename': renameGroup,
  '/v1/groups/replace': replaceInvite,
  '/v1/groups/view': viewGroup,
  '/v1/rounds': startRound,
  '/v1/rounds/answer': answerQuestion,
  '/v1/rounds/hint': useHint,
  '/v1/rounds/next': nextQuestion,
  '/v1/rounds/resume': resumeSaved,
  '/v1/me/announced': announced,
  '/v1/missed': missedList,
  '/v1/nickname': setNickname,
  '/v1/nickname/leave': leaveBoards,
  '/v1/nickname/public': setPublic,
  '/v1/progress/share': shareProgress,
  '/v1/recovery': recoveryCode,
  '/v1/recovery/use': applyCode,
  '/v1/reports': report,
}

async function handle(request: Request, env: Env, origin: string | null): Promise<Response> {
  const url = new URL(request.url)
  const ctx = makeCtx(env)

  if (request.method === 'OPTIONS') {
    // Never needed by the game's own requests, but harmless to answer.
    const headers: Record<string, string> = { 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400' }
    if (origin) headers['Access-Control-Allow-Origin'] = origin
    return new Response(null, { status: 204, headers })
  }

  if (request.method === 'GET' && url.pathname === '/v1/health') {
    return json(200, { ok: true, catalog: ctx.catalog.length, config: ctx.config.version }, origin)
  }

  const isSession = url.pathname === '/v1/session'
  if (request.method !== 'POST' || (!isSession && !(url.pathname in deviceRoutes))) {
    return json(404, { error: 'not-found' }, origin)
  }

  const text = await request.text()
  if (new TextEncoder().encode(text).length > MAX_BODY) return json(413, { error: 'too-large' }, origin)
  let body: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(text || '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object')
    body = parsed as Record<string, unknown>
  } catch {
    return json(400, { error: 'bad-request' }, origin)
  }

  const clock = testClock(env, body)
  if (clock) ctx.now = () => clock

  if (isSession) return json(200, await session(ctx, body), origin)

  const deviceId = typeof body.deviceId === 'string' ? body.deviceId : null
  if (!deviceId || !(await ctx.db.device(deviceId))) return json(401, { error: 'unknown-device' }, origin)
  return json(200, await deviceRoutes[url.pathname](ctx, deviceId, body), origin)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = allowedOrigin(request.headers.get('Origin'))
    try {
      return await handle(request, env, origin)
    } catch (err) {
      if (err instanceof ApiError) return json(err.status, { error: err.code }, origin)
      if (err instanceof DailyLimit) return json(503, { error: 'daily-limit' }, origin)
      console.error(err instanceof Error ? err.message : err)
      return json(500, { error: 'server' }, origin)
    }
  },
} satisfies ExportedHandler<Env>
