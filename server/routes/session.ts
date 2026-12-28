// POST /v1/session: the one startup call (contracts/api.md, research R12).
import { levelFor, type LevelView } from '../../src/game/progress.ts'
import type { Ctx } from '../context.ts'
import { currentOf, type Current } from './rounds.ts'

export type Me = {
  level: LevelView
  best: { classic: number | null; survival: number | null }
  badges: { id: string; earned: boolean; awardedAt: string | null; progress?: { n: number; of: number } }[]
  unannounced: string[]
}

export async function me(ctx: Ctx, deviceId: string): Promise<Me> {
  const p = await ctx.db.progress(deviceId)
  return {
    level: levelFor(p?.xp ?? 0, ctx.config),
    best: { classic: p?.best_classic ?? null, survival: p?.best_survival ?? null },
    badges: [], // US3
    unannounced: [],
  }
}

export async function session(ctx: Ctx, body: { deviceId?: unknown }) {
  const now = ctx.now()
  const given = typeof body.deviceId === 'string' ? body.deviceId : null
  const known = given ? await ctx.db.device(given) : null

  if (known) {
    await ctx.db.run('UPDATE device SET last_seen_at = ? WHERE id = ?', now, known.id)
    return { deviceId: known.id, me: await me(ctx, known.id), current: await currentOf(ctx, known.id) }
  }

  const id = crypto.randomUUID()
  await ctx.db.batch([
    ctx.db.prepare('INSERT INTO device (id, created_at, last_seen_at) VALUES (?, ?, ?)', id, now, now),
    ctx.db.prepare('INSERT INTO progress (device_id) VALUES (?)', id),
  ])
  return { deviceId: id, me: await me(ctx, id), current: {} as Current }
}
