// Joining, renaming and leaving the leaderboards (specs/004-leaderboards/contracts/api.md).
import { cleanNickname, nicknameKey } from '../../src/game/nickname.ts'
import { ApiError, type Ctx } from '../context.ts'
import { easternDay } from '../day.ts'
import { isOffensive } from '../word-filter.ts'
import { settleBoards } from './board.ts'

export type GroupRef = { id: string; name: string }

export type Player = {
  nickname: string | null
  /** False once the owner has blocked this device. */
  canJoin: boolean
  /** On the public boards. */
  public: boolean
  /** What their groups see of their progress: all that is shared, nothing (false), or nothing until they're told (null). */
  progress: boolean | null
  groups: GroupRef[]
}

type PlayerRow = { name: string | null; public: 0 | 1; progress: 0 | 1 | null; blocked: 0 | 1; day: string; changes: number }

const playerRow = (ctx: Ctx, deviceId: string) =>
  ctx.db.first<PlayerRow>('SELECT name, public, progress, blocked, day, changes FROM player WHERE device_id = ?', deviceId)

export async function playerOf(ctx: Ctx, deviceId: string): Promise<Player> {
  const [row, groups] = await Promise.all([
    playerRow(ctx, deviceId),
    ctx.db.all<GroupRef>(
      'SELECT g.id, g.name FROM group_member m JOIN player_group g ON g.id = m.group_id WHERE m.device_id = ? ORDER BY m.id',
      deviceId,
    ),
  ])
  const nickname = row?.name ?? null
  return { nickname, canJoin: row?.blocked !== 1, public: nickname !== null && row!.public === 1, progress: row?.progress == null ? null : row.progress === 1, groups }
}

/** POST /v1/nickname: join, or change the name. Repeating the same name changes nothing. `public` counts only on a join. */
export async function setNickname(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<Player> {
  const name = typeof body.name === 'string' ? cleanNickname(body.name, ctx.config) : null
  const before = await playerRow(ctx, deviceId)
  if (before?.blocked) throw new ApiError(403, 'name-blocked')
  if (name === null) throw new ApiError(400, 'name-invalid')
  if (isOffensive(name)) throw new ApiError(400, 'name-not-allowed')
  if (before?.name === name) return playerOf(ctx, deviceId)
  const isPublic = before?.name ? before.public : body.public === false ? 0 : 1

  await settleBoards(ctx)
  const now = ctx.now()
  try {
    // The limit is checked again here, so requests at once can't get past it. A first join isn't a change.
    await ctx.db.run(
      `INSERT INTO player (device_id, name, key, joined_at, day, public) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (device_id) DO UPDATE SET name = excluded.name, key = excluded.key, public = excluded.public,
         joined_at = COALESCE(player.joined_at, excluded.joined_at),
         changes = CASE WHEN player.day = excluded.day THEN player.changes + 1 ELSE 1 END, day = excluded.day
       WHERE player.blocked = 0 AND player.name IS NOT excluded.name AND (player.day <> excluded.day OR player.changes < ?)`,
      deviceId,
      name,
      nicknameKey(name),
      now,
      easternDay(now, ctx.config.dayTimeZone),
      isPublic,
      ctx.config.nickname.changesPerDay,
    )
  } catch (err) {
    if (err instanceof Error && /UNIQUE constraint failed: player\.key/.test(err.message)) throw new ApiError(409, 'name-taken')
    throw err
  }
  if ((await playerRow(ctx, deviceId))?.name !== name) throw new ApiError(429, 'name-changes')
  return playerOf(ctx, deviceId)
}

/** POST /v1/nickname/public: on or off the public boards. Going on counts as joining now, so no closed board can be won. */
export async function setPublic(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<Player> {
  if (typeof body.public !== 'boolean') throw new ApiError(400, 'bad-request')
  await settleBoards(ctx)
  const on = body.public ? 1 : 0
  await ctx.db.run(
    `UPDATE player SET public = ?, joined_at = CASE WHEN ? = 1 THEN ? ELSE joined_at END
     WHERE device_id = ? AND name IS NOT NULL AND public <> ?`,
    on,
    on,
    ctx.now(),
    deviceId,
    on,
  )
  return playerOf(ctx, deviceId)
}

/** POST /v1/progress/share: whether the player's groups see their progress (014). */
export async function shareProgress(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<Player> {
  if (typeof body.show !== 'boolean') throw new ApiError(400, 'bad-request')
  await ctx.db.run('UPDATE player SET progress = ? WHERE device_id = ?', body.show ? 1 : 0, deviceId)
  return playerOf(ctx, deviceId)
}

/** POST /v1/nickname/leave: off the public boards. The nickname goes too, unless a group still needs it. */
export async function leaveBoards(ctx: Ctx, deviceId: string): Promise<Player> {
  await settleBoards(ctx) // a board that already closed keeps its result
  const inGroup = 'EXISTS (SELECT 1 FROM group_member m WHERE m.device_id = player.device_id)'
  await ctx.db.batch([
    ctx.db.prepare(`UPDATE player SET public = 0 WHERE device_id = ? AND ${inGroup}`, deviceId),
    ctx.db.prepare(`UPDATE player SET name = NULL, key = NULL, joined_at = NULL, public = 1 WHERE device_id = ? AND NOT ${inGroup}`, deviceId),
  ])
  return playerOf(ctx, deviceId)
}
