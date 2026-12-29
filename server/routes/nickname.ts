// Joining, renaming and leaving the leaderboards (specs/004-leaderboards/contracts/api.md).
import { cleanNickname, nicknameKey } from '../../src/game/nickname.ts'
import { ApiError, type Ctx } from '../context.ts'
import { easternDay } from '../day.ts'
import { isOffensive } from '../word-filter.ts'
import { settleBoards } from './board.ts'

export type Player = {
  nickname: string | null
  /** False once the owner has blocked this device. */
  canJoin: boolean
}

type PlayerRow = { name: string | null; blocked: 0 | 1; day: string; changes: number }

const playerRow = (ctx: Ctx, deviceId: string) =>
  ctx.db.first<PlayerRow>('SELECT name, blocked, day, changes FROM player WHERE device_id = ?', deviceId)

export async function playerOf(ctx: Ctx, deviceId: string): Promise<Player> {
  const row = await playerRow(ctx, deviceId)
  return { nickname: row?.name ?? null, canJoin: row?.blocked !== 1 }
}

/** POST /v1/nickname: join, or change the name. Repeating the same name changes nothing. */
export async function setNickname(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<{ nickname: string }> {
  const name = typeof body.name === 'string' ? cleanNickname(body.name, ctx.config) : null
  const before = await playerRow(ctx, deviceId)
  if (before?.blocked) throw new ApiError(403, 'name-blocked')
  if (name === null) throw new ApiError(400, 'name-invalid')
  if (isOffensive(name)) throw new ApiError(400, 'name-not-allowed')
  if (before?.name === name) return { nickname: name }

  await settleBoards(ctx)
  const now = ctx.now()
  try {
    // The limit is checked again here, so requests at once can't get past it. A first join isn't a change.
    await ctx.db.run(
      `INSERT INTO player (device_id, name, key, joined_at, day) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (device_id) DO UPDATE SET name = excluded.name, key = excluded.key,
         joined_at = COALESCE(player.joined_at, excluded.joined_at),
         changes = CASE WHEN player.day = excluded.day THEN player.changes + 1 ELSE 1 END, day = excluded.day
       WHERE player.blocked = 0 AND player.name IS NOT excluded.name AND (player.day <> excluded.day OR player.changes < ?)`,
      deviceId,
      name,
      nicknameKey(name),
      now,
      easternDay(now, ctx.config.dayTimeZone),
      ctx.config.nickname.changesPerDay,
    )
  } catch (err) {
    if (err instanceof Error && /UNIQUE constraint failed: player\.key/.test(err.message)) throw new ApiError(409, 'name-taken')
    throw err
  }
  if ((await playerRow(ctx, deviceId))?.name !== name) throw new ApiError(429, 'name-changes')
  return { nickname: name }
}

/** POST /v1/nickname/leave: off every board. Progress and badges stay. */
export async function leaveBoards(ctx: Ctx, deviceId: string): Promise<Record<string, never>> {
  await settleBoards(ctx) // a board that already closed keeps its result
  await ctx.db.run('UPDATE player SET name = NULL, key = NULL, joined_at = NULL WHERE device_id = ?', deviceId)
  return {}
}
