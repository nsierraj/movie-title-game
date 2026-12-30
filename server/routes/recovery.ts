// Recovery codes (specs/007-recovery-code/contracts/api.md). A code leads to a device ID, which is the
// player, so a recovery copies nothing.
import { levelFor } from '../../src/game/progress.ts'
import { cleanCode, newCode } from '../../src/game/recovery.ts'
import { ApiError, type Ctx } from '../context.ts'
import { easternDay } from '../day.ts'
import { leaveAllGroups } from './groups.ts'
import { leaveBoards, playerOf } from './nickname.ts'

type Replaces = { level: number; badges: number; nickname: string | null; groups: number; hasCode: boolean }

const makeCode = () => newCode((n) => crypto.getRandomValues(new Uint8Array(n)))

async function codeOf(ctx: Ctx, deviceId: string): Promise<string | null> {
  return (await ctx.db.first<{ code: string }>('SELECT code FROM recovery WHERE device_id = ?', deviceId))?.code ?? null
}

/** POST /v1/recovery: this player's code. `replace` names the code to cancel, so a repeat can't cancel its successor. */
export async function recoveryCode(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<{ code: string }> {
  if (!(await ctx.db.progress(deviceId))?.rounds_finished) throw new ApiError(409, 'no-progress')
  await ctx.db.run(
    'INSERT INTO recovery (device_id, code, created_at) VALUES (?, ?, ?) ON CONFLICT (device_id) DO NOTHING',
    deviceId,
    makeCode(),
    ctx.now(),
  )
  if (typeof body.replace === 'string') {
    await ctx.db.run('UPDATE recovery SET code = ?, created_at = ? WHERE device_id = ? AND code = ?', makeCode(), ctx.now(), deviceId, body.replace)
  }
  return { code: (await codeOf(ctx, deviceId))! }
}

/** What this device would lose, or null if it has nothing yet. */
async function progressAt(ctx: Ctx, deviceId: string): Promise<Replaces | null> {
  const [progress, badges, player, code] = await Promise.all([
    ctx.db.progress(deviceId),
    ctx.db.first<{ n: number }>('SELECT COUNT(*) AS n FROM badge_award WHERE device_id = ?', deviceId),
    playerOf(ctx, deviceId),
    codeOf(ctx, deviceId),
  ])
  if (!progress?.rounds_finished && player.nickname === null) return null
  return { level: levelFor(progress?.xp ?? 0, ctx.config).level, badges: badges?.n ?? 0, nickname: player.nickname, groups: player.groups.length, hasCode: code !== null }
}

/** POST /v1/recovery/use: the player a code belongs to, or first what this device would lose. */
export async function applyCode(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<{ deviceId: string } | { replaces: Replaces }> {
  const code = typeof body.code === 'string' ? cleanCode(body.code) : null
  if (!code) throw new ApiError(404, 'code-wrong')
  const day = easternDay(ctx.now(), ctx.config.dayTimeZone)
  const tried = await ctx.db.first<{ tries: number }>('SELECT tries FROM recovery_try WHERE device_id = ? AND day = ?', deviceId, day)
  if ((tried?.tries ?? 0) >= ctx.config.limits.codeTriesPerDay) throw new ApiError(429, 'code-tries')

  const owner = await ctx.db.first<{ device_id: string }>('SELECT device_id FROM recovery WHERE code = ?', code)
  if (!owner) {
    await ctx.db.run(
      `INSERT INTO recovery_try (device_id, day, tries) VALUES (?, ?, 1)
       ON CONFLICT (device_id) DO UPDATE SET tries = CASE WHEN day = excluded.day THEN tries + 1 ELSE 1 END, day = excluded.day`,
      deviceId,
      day,
    )
    throw new ApiError(404, 'code-wrong')
  }
  if (owner.device_id === deviceId) throw new ApiError(409, 'code-same')

  const replaces = await progressAt(ctx, deviceId)
  if (replaces && body.confirm !== true) return { replaces }
  // Without a code nobody can come back to this progress, so it leaves its groups and its nickname is free again.
  if (!replaces?.hasCode) {
    await leaveAllGroups(ctx, deviceId)
    if (replaces?.nickname) await leaveBoards(ctx, deviceId)
  }
  return { deviceId: owner.device_id }
}
