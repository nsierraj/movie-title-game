// POST /v1/session: the one startup call (contracts/api.md, research R12).
import { countMovies } from '../../src/game/filter.ts'
import type { Ctx } from '../context.ts'
import { settleBoards } from './board.ts'
import { me } from './me.ts'
import { currentOf, type Current } from './rounds.ts'

export async function session(ctx: Ctx, body: { deviceId?: unknown }) {
  const now = ctx.now()
  const movieCounts = countMovies(ctx.catalog, ctx.config)
  const given = typeof body.deviceId === 'string' ? body.deviceId : null
  const known = given ? await ctx.db.device(given) : null

  if (known) {
    await settleBoards(ctx) // before `me`, which lists a badge just won
    await ctx.db.run('UPDATE device SET last_seen_at = ? WHERE id = ?', now, known.id)
    return { deviceId: known.id, me: await me(ctx, known.id), current: await currentOf(ctx, known.id), movieCounts }
  }

  const id = crypto.randomUUID()
  await ctx.db.batch([
    ctx.db.prepare('INSERT INTO device (id, created_at, last_seen_at) VALUES (?, ?, ?)', id, now, now),
    ctx.db.prepare('INSERT INTO progress (device_id) VALUES (?)', id),
  ])
  return { deviceId: id, me: await me(ctx, id), current: {} as Current, movieCounts }
}
