// Private groups (specs/010-family-groups/contracts/api.md). Someone who isn't in a group gets the same
// answer whether it exists or not, and members are named by `ref`, never by device ID.
import { cleanName } from '../../src/game/nickname.ts'
import { cleanCode, INVITE_LENGTH, newCode } from '../../src/game/recovery.ts'
import { ApiError, type Ctx } from '../context.ts'
import { easternDay } from '../day.ts'
import { isOffensive } from '../word-filter.ts'
import { me, type Me } from './me.ts'
import { playerOf, setNickname, type Player } from './nickname.ts'

type Body = Record<string, unknown>

export type GroupView = {
  id: string
  name: string
  code: string
  /** The player asking manages it: they have been in it the longest. */
  manager: boolean
  members: { ref: number; name: string | null; you: boolean; manager: boolean }[]
}
/** What a group sees of someone in it (014). `shared` is null until that player is told, and `progress` null unless it's true. */
export type MemberView = {
  name: string | null
  shared: boolean | null
  progress: { level: Me['level']; best: Me['best']; streak: number; badges: string[] } | null
}
/** `group` is null once the player is out of it. */
export type GroupReply = { group: GroupView | null; player: Player }

const makeCode = () => newCode((n) => crypto.getRandomValues(new Uint8Array(n)), INVITE_LENGTH)
const text = (value: unknown) => (typeof value === 'string' ? value : '')

async function groupOf(ctx: Ctx, deviceId: string, id: string): Promise<GroupView | null> {
  const [group, members] = await Promise.all([
    ctx.db.first<{ id: string; name: string; code: string }>('SELECT id, name, code FROM player_group WHERE id = ?', id),
    ctx.db.all<{ ref: number; device_id: string; name: string | null }>(
      `SELECT m.id AS ref, m.device_id, p.name FROM group_member m LEFT JOIN player p ON p.device_id = m.device_id
       WHERE m.group_id = ? ORDER BY m.id`,
      id,
    ),
  ])
  if (!group || !members.some((m) => m.device_id === deviceId)) return null
  return {
    ...group,
    manager: members[0].device_id === deviceId,
    members: members.map((m, i) => ({ ref: m.ref, name: m.name, you: m.device_id === deviceId, manager: i === 0 })),
  }
}

async function reply(ctx: Ctx, deviceId: string, id: string): Promise<GroupReply> {
  const [group, player] = await Promise.all([groupOf(ctx, deviceId, id), playerOf(ctx, deviceId)])
  return { group, player }
}

async function memberOf(ctx: Ctx, deviceId: string, body: Body): Promise<GroupView> {
  const group = await groupOf(ctx, deviceId, text(body.id))
  if (!group) throw new ApiError(404, 'group-gone')
  return group
}

async function managed(ctx: Ctx, deviceId: string, body: Body): Promise<GroupView> {
  const group = await memberOf(ctx, deviceId, body)
  if (!group.manager) throw new ApiError(403, 'not-manager')
  return group
}

function groupName(ctx: Ctx, raw: unknown): string {
  const name = cleanName(text(raw), ctx.config.groups)
  if (name === null) throw new ApiError(400, 'group-name-invalid')
  if (isOffensive(name)) throw new ApiError(400, 'group-name-not-allowed')
  return name
}

/** The page said what the group will see, so sharing starts, unless the player has already chosen. */
async function told(ctx: Ctx, deviceId: string, body: Body): Promise<void> {
  if (body.told === true) await ctx.db.run('UPDATE player SET progress = 1 WHERE device_id = ? AND progress IS NULL', deviceId)
}

/** A first nickname, off the public boards unless the player ticked the box. */
async function needNickname(ctx: Ctx, deviceId: string, player: Player, body: Body): Promise<void> {
  if (player.nickname === null) await setNickname(ctx, deviceId, { name: body.nickname, public: body.public === true })
}

/** POST /v1/groups/create: the browser picks `id`, so a repeat returns the group it already made. */
export async function createGroup(ctx: Ctx, deviceId: string, body: Body): Promise<GroupReply> {
  const id = text(body.id)
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) throw new ApiError(400, 'bad-request')
  const before = await reply(ctx, deviceId, id)
  if (before.group) return before
  const name = groupName(ctx, body.name)
  const { perPlayer } = ctx.config.groups
  if (before.player.groups.length >= perPlayer) throw new ApiError(409, 'too-many-groups')
  await needNickname(ctx, deviceId, before.player, body)
  const now = ctx.now()
  await ctx.db.batch([
    ctx.db.prepare(
      `INSERT INTO player_group (id, name, code, created_at) SELECT ?, ?, ?, ?
       WHERE (SELECT COUNT(*) FROM group_member WHERE device_id = ?) < ? ON CONFLICT (id) DO NOTHING`,
      id,
      name,
      makeCode(),
      now,
      deviceId,
      perPlayer,
    ),
    ctx.db.prepare('INSERT INTO group_member (group_id, device_id, joined_at) SELECT ?, ?, ? WHERE changes() = 1', id, deviceId, now),
  ])
  await told(ctx, deviceId, body)
  const after = await reply(ctx, deviceId, id)
  if (!after.group) throw new ApiError(409, 'too-many-groups')
  return after
}

/** The group an invite leads to. Wrong ones count against the day's limit. */
async function invited(ctx: Ctx, deviceId: string, body: Body): Promise<{ id: string; name: string; code: string; members: number }> {
  const day = easternDay(ctx.now(), ctx.config.dayTimeZone)
  const tried = await ctx.db.first<{ tries: number }>('SELECT tries FROM invite_try WHERE device_id = ? AND day = ?', deviceId, day)
  if ((tried?.tries ?? 0) >= ctx.config.groups.codeTriesPerDay) throw new ApiError(429, 'code-tries')
  const code = cleanCode(text(body.code), INVITE_LENGTH)
  // Something that can't be a code isn't a guess.
  if (!code) throw new ApiError(404, 'invite-wrong')
  const group = await ctx.db.first<{ id: string; name: string; code: string; members: number }>(
    'SELECT id, name, code, (SELECT COUNT(*) FROM group_member m WHERE m.group_id = g.id) AS members FROM player_group g WHERE code = ?',
    code,
  )
  if (group) return group
  await ctx.db.run(
    `INSERT INTO invite_try (device_id, day, tries) VALUES (?, ?, 1)
     ON CONFLICT (device_id) DO UPDATE SET tries = CASE WHEN day = excluded.day THEN tries + 1 ELSE 1 END, day = excluded.day`,
    deviceId,
    day,
  )
  throw new ApiError(404, 'invite-wrong')
}

/** POST /v1/groups/invite: what an invite shows before joining. */
export async function viewInvite(ctx: Ctx, deviceId: string, body: Body): Promise<{ name: string; members: number; joined: string | null }> {
  const group = await invited(ctx, deviceId, body)
  const { groups } = await playerOf(ctx, deviceId)
  return { name: group.name, members: group.members, joined: groups.some((g) => g.id === group.id) ? group.id : null }
}

/** POST /v1/groups/join: joining twice changes nothing. */
export async function joinGroup(ctx: Ctx, deviceId: string, body: Body): Promise<GroupReply> {
  const { id, code, members } = await invited(ctx, deviceId, body)
  const before = await reply(ctx, deviceId, id)
  if (before.group) return before
  const limits = ctx.config.groups
  if (members >= limits.members) throw new ApiError(409, 'group-full')
  if (before.player.groups.length >= limits.perPlayer) throw new ApiError(409, 'too-many-groups')
  await needNickname(ctx, deviceId, before.player, body)
  // Checked again here, so requests at once can't get past the limits or use an invite just replaced.
  await ctx.db.run(
    `INSERT INTO group_member (group_id, device_id, joined_at) SELECT g.id, ?, ? FROM player_group g
     WHERE g.code = ? AND (SELECT COUNT(*) FROM group_member m WHERE m.group_id = g.id) < ?
       AND (SELECT COUNT(*) FROM group_member m WHERE m.device_id = ?) < ? ON CONFLICT DO NOTHING`,
    deviceId,
    ctx.now(),
    code,
    limits.members,
    deviceId,
    limits.perPlayer,
  )
  await told(ctx, deviceId, body)
  const after = await reply(ctx, deviceId, id)
  if (!after.group) throw new ApiError(409, 'group-full')
  return after
}

/** POST /v1/groups/view */
export async function viewGroup(ctx: Ctx, deviceId: string, body: Body): Promise<GroupReply> {
  const { id } = await memberOf(ctx, deviceId, body)
  return reply(ctx, deviceId, id)
}

/** POST /v1/groups/member: someone's progress, for the people in a group with them. */
export async function viewMember(ctx: Ctx, deviceId: string, body: Body): Promise<MemberView> {
  const { id } = await memberOf(ctx, deviceId, body)
  const member =
    typeof body.ref === 'number' ? await ctx.db.first<{ device_id: string }>('SELECT device_id FROM group_member WHERE id = ? AND group_id = ?', body.ref, id) : null
  if (!member) throw new ApiError(404, 'member-gone')
  const { nickname: name, progress: shared } = await playerOf(ctx, member.device_id)
  if (!shared) return { name, shared, progress: null }
  const { level, best, daily, badges } = await me(ctx, member.device_id)
  return { name, shared, progress: { level, best, streak: daily.streak.days, badges: badges.filter((b) => b.earned).map((b) => b.id) } }
}

/** POST /v1/groups/leave. The last one out deletes the group. */
export async function leaveGroup(ctx: Ctx, deviceId: string, body: Body): Promise<GroupReply> {
  const id = text(body.id)
  await ctx.db.batch([
    ctx.db.prepare('DELETE FROM group_member WHERE group_id = ? AND device_id = ?', id, deviceId),
    ctx.db.prepare('DELETE FROM player_group WHERE id = ? AND NOT EXISTS (SELECT 1 FROM group_member WHERE group_id = ?)', id, id),
  ])
  return reply(ctx, deviceId, id)
}

/** For progress nobody can come back to (007). */
export async function leaveAllGroups(ctx: Ctx, deviceId: string): Promise<void> {
  for (const { id } of (await playerOf(ctx, deviceId)).groups) await leaveGroup(ctx, deviceId, { id })
}

/** POST /v1/groups/rename */
export async function renameGroup(ctx: Ctx, deviceId: string, body: Body): Promise<GroupReply> {
  const { id } = await managed(ctx, deviceId, body)
  await ctx.db.run('UPDATE player_group SET name = ? WHERE id = ?', groupName(ctx, body.name), id)
  return reply(ctx, deviceId, id)
}

/** POST /v1/groups/remove: also replaces the invite, unless that member had already left. */
export async function removeMember(ctx: Ctx, deviceId: string, body: Body): Promise<GroupReply> {
  const { id, members } = await managed(ctx, deviceId, body)
  const member = members.find((m) => m.ref === body.ref)
  if (member?.you) throw new ApiError(400, 'bad-request')
  if (member) {
    await ctx.db.batch([
      ctx.db.prepare('DELETE FROM group_member WHERE id = ? AND group_id = ?', member.ref, id),
      ctx.db.prepare('UPDATE player_group SET code = ? WHERE id = ? AND changes() = 1', makeCode(), id),
    ])
  }
  return reply(ctx, deviceId, id)
}

/** POST /v1/groups/replace: `code` names the invite to cancel, so a repeat can't cancel its successor. */
export async function replaceInvite(ctx: Ctx, deviceId: string, body: Body): Promise<GroupReply> {
  const { id } = await managed(ctx, deviceId, body)
  await ctx.db.run('UPDATE player_group SET code = ? WHERE id = ? AND code = ?', makeCode(), id, text(body.code))
  return reply(ctx, deviceId, id)
}

/** POST /v1/groups/delete. Nobody loses a score, badge or nickname. A repeat finds nothing to delete. */
export async function deleteGroup(ctx: Ctx, deviceId: string, body: Body): Promise<GroupReply> {
  const { groups } = await playerOf(ctx, deviceId)
  if (groups.some((g) => g.id === body.id)) {
    const { id } = await managed(ctx, deviceId, body)
    await ctx.db.run('DELETE FROM player_group WHERE id = ?', id)
  }
  return reply(ctx, deviceId, text(body.id))
}
