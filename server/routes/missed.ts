// Titles I missed (specs/006-missed-titles). Computed from the locked answers, never stored.
import type { Ctx } from '../context.ts'

export type MissedMovie = { movieId: string; titles: { original: string; mexico: string; spain: string | null } }

/** Titles as the catalog has them now. A movie no longer in it is left out. */
function toMissed(ctx: Ctx, rows: { movie_id: string }[]): MissedMovie[] {
  const byId = new Map(ctx.catalog.map((m) => [m.id, m.titles]))
  return rows.flatMap(({ movie_id }) => {
    const titles = byId.get(movie_id)
    return titles ? [{ movieId: movie_id, titles: { original: titles.original, mexico: titles.mexico, spain: titles.spain } }] : []
  })
}

/** POST /v1/missed: the movies whose latest answer by this device was wrong, latest miss first. */
export async function missedList(ctx: Ctx, deviceId: string): Promise<{ movies: MissedMovie[] }> {
  const rows = await ctx.db.all<{ movie_id: string }>(
    `SELECT movie_id FROM (
       SELECT q.movie_id, a.correct, a.answered_at, a.rowid AS n,
         ROW_NUMBER() OVER (PARTITION BY q.movie_id ORDER BY a.answered_at DESC, a.rowid DESC) AS latest
       FROM round r JOIN answer a ON a.round_id = r.id
       JOIN round_question q ON q.round_id = a.round_id AND q.idx = a.idx
       WHERE r.device_id = ?)
     WHERE latest = 1 AND correct = 0 ORDER BY answered_at DESC, n DESC`,
    deviceId,
  )
  return { movies: toMissed(ctx, rows) }
}

/** The movies missed in one round, in the order asked. */
export async function missedIn(ctx: Ctx, roundId: string): Promise<MissedMovie[]> {
  const rows = await ctx.db.all<{ movie_id: string }>(
    `SELECT q.movie_id FROM answer a JOIN round_question q ON q.round_id = a.round_id AND q.idx = a.idx
     WHERE a.round_id = ? AND a.correct = 0 ORDER BY a.idx`,
    roundId,
  )
  return toMissed(ctx, rows)
}
