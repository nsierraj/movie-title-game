// POST /v1/reports: "Report this title" on the reveal card (spec US4, FR-023; contracts/api.md).
import { ApiError, type Ctx } from '../context.ts'
import { int, ownRound } from './rounds.ts'

export type ReportStatus = { status: 'recorded' | 'already-reported' }

/** Record a report of an answered question. The movie and language come from the stored round. */
export async function report(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<ReportStatus> {
  const round = await ownRound(ctx, deviceId, body.roundId)
  const idx = int(body.idx)
  if (idx === null) throw new ApiError(400, 'bad-request')
  const q = await ctx.db.question(round.id, idx)
  if (!q || !(await ctx.db.answer(round.id, idx))) throw new ApiError(409, 'stale')

  const { meta } = await ctx.db.run(
    `INSERT INTO report (id, device_id, movie_id, start_lang, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (device_id, movie_id) DO NOTHING`,
    crypto.randomUUID().slice(0, 8), // short: the owner types it into the scripts
    deviceId,
    q.movie_id,
    round.start_lang,
    ctx.now(),
  )
  return { status: meta.changes === 1 ? 'recorded' : 'already-reported' }
}
