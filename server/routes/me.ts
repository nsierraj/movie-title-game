// A device's progress (`me` in /v1/session) and POST /v1/me/announced (contracts/api.md).
import { badgeProgress } from '../../src/game/badges.ts'
import { levelFor, type LevelView } from '../../src/game/progress.ts'
import type { Ctx } from '../context.ts'
import { totalFor } from '../views.ts'
import { dailyStatus, type DailyStatus } from './daily.ts'
import { playerOf, type Player } from './nickname.ts'

export type Me = {
  level: LevelView
  best: { classic: number | null; survival: number | null }
  badges: { id: string; earned: boolean; awardedAt: string | null; progress?: { n: number; of: number } }[]
  unannounced: string[]
  daily: DailyStatus
  player: Player
  saved: SavedRound | null
}

/** The Classic or Survival round waiting to be continued (specs/012-redesign). */
export type SavedRound = { roundId: string; mode: 'classic' | 'survival'; idx: number; total: number | null; score: number }

export async function me(ctx: Ctx, deviceId: string): Promise<Me> {
  const [p, totals, awards, daily, player, round] = await Promise.all([
    ctx.db.progress(deviceId),
    ctx.db.snapshot(deviceId),
    ctx.db.all<{ badge_id: string; awarded_at: string; announced: 0 | 1 }>('SELECT badge_id, awarded_at, announced FROM badge_award WHERE device_id = ?', deviceId),
    dailyStatus(ctx, deviceId),
    playerOf(ctx, deviceId),
    ctx.db.savedRound(deviceId),
  ])
  const awardOf = new Map(awards.map((a) => [a.badge_id, a]))
  return {
    level: levelFor(p?.xp ?? 0, ctx.config),
    best: totals.best,
    badges: ctx.config.badges.map((b) => {
      const award = awardOf.get(b.id)
      const progress = badgeProgress(b, { ...totals, dailyStreak: daily.streak.days })
      return { id: b.id, earned: award !== undefined, awardedAt: award?.awarded_at ?? null, ...(progress && { progress }) }
    }),
    // From config, so a badge that was since removed from it is never announced.
    unannounced: ctx.config.badges.filter((b) => awardOf.get(b.id)?.announced === 0).map((b) => b.id),
    daily,
    player,
    saved: round && { roundId: round.id, mode: round.mode as SavedRound['mode'], idx: round.next_idx, total: totalFor(round, ctx.config), score: round.score },
  }
}

/** The browser has shown these badges, so the next session doesn't list them again. */
export async function announced(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<Record<string, never>> {
  const ids = Array.isArray(body.badges) ? body.badges.filter((b) => typeof b === 'string') : []
  await ctx.db.run(
    'UPDATE badge_award SET announced = 1 WHERE device_id = ? AND badge_id IN (SELECT value FROM json_each(?))',
    deviceId,
    JSON.stringify(ids),
  )
  return {}
}
