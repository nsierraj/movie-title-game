// The leaderboards: read from finished rounds, never stored (specs/004-leaderboards/research.md).
// Only this file builds what the API says about other players: nickname, rank, score and time.
import { lastDayOf, periodBefore, periodOf, rankEntries, type BoardKind, type Entry, type Ranked } from '../../src/game/board.ts'
import { ApiError, type Ctx } from '../context.ts'
import { easternDay, nextMidnight } from '../day.ts'
import type { RoundRow } from '../db.ts'
import { playerOf, type GroupRef } from './nickname.ts'
import { int } from './rounds.ts'

const PAGE = 100
/** Closed boards still recorded if nobody opened the game since: about a month. */
const LOOKBACK = { daily: 35, survival: 4 } as const
const KINDS = ['daily', 'survival'] as const

export type BoardView = {
  kind: BoardKind
  /** The date, or the week's Monday. */
  period: string
  closesAt: string
  rows: { rank: number; name: string; score: number; ms: number; you: boolean; /** Names them to /v1/groups/member; only on a group's board. */ ref?: number }[]
  more: boolean
  you: { rank: number; score: number; ms: number } | null
  /** Survival personal best; null on the daily board. */
  best: number | null
  previous: { names: string[]; score: number } | null
}

/** Whose board: everyone on the public one, or a group's members. */
type Scope = 'public' | { group: string }

type BoardEntry = Entry & { joinedAt: string; day: string }

const todayOf = (ctx: Ctx) => easternDay(ctx.now(), ctx.config.dayTimeZone)

/** Noon UTC is the same date in US Eastern, so this is the midnight that ends the board's last day. */
const closesAt = (ctx: Ctx, kind: BoardKind, period: string) =>
  nextMidnight(`${lastDayOf(kind, period)}T12:00:00Z`, ctx.config.dayTimeZone)

/** Counted rounds of the players in `scope` that ended from `from` to `to`. `day` is the date a round ended. */
function entriesBetween(ctx: Ctx, scope: Scope, kind: BoardKind, from: string, to: string): Promise<BoardEntry[]> {
  const counted =
    kind === 'daily'
      ? "r.daily_date BETWEEN ? AND ? AND r.day = r.daily_date AND r.status = 'finished'"
      : "r.mode = 'survival' AND r.day BETWEEN ? AND ? AND r.daily_date IS NULL AND r.filter_json IS NULL AND r.status IN ('finished', 'completed')"
  const members = scope === 'public' ? 'p.public = 1' : 'p.device_id IN (SELECT m.device_id FROM group_member m WHERE m.group_id = ?)'
  return ctx.db.all<BoardEntry>(
    `SELECT r.device_id AS deviceId, p.name, p.joined_at AS joinedAt, r.day, r.score,
       COALESCE((SELECT SUM(a.ms) FROM answer a WHERE a.round_id = r.id), 0) AS ms
     FROM round r JOIN player p ON p.device_id = r.device_id WHERE p.name IS NOT NULL AND ${counted} AND ${members}`,
    from,
    to,
    ...(scope === 'public' ? [] : [scope.group]),
  )
}

const boardOf = async (ctx: Ctx, scope: Scope, kind: BoardKind, period: string): Promise<Ranked<BoardEntry>[]> =>
  rankEntries(await entriesBetween(ctx, scope, kind, period, lastDayOf(kind, period)))

const openBoard = (ctx: Ctx, scope: Scope, kind: BoardKind) => boardOf(ctx, scope, kind, periodOf(kind, todayOf(ctx)))

/**
 * Record the public boards that closed since the last request, with their winners and badges (research R2).
 * Every request that could show or change a result calls this first. The winners go in only while the
 * board isn't recorded, so of two requests at once the first decides.
 */
export async function settleBoards(ctx: Ctx): Promise<void> {
  const today = todayOf(ctx)
  const closed = KINDS.flatMap((kind) => {
    const periods: string[] = []
    let period = periodOf(kind, today)
    while (periods.length < LOOKBACK[kind]) periods.push((period = periodBefore(kind, period)))
    return periods.map((p) => ({ kind, period: p }))
  })
  const missing = await ctx.db.all<{ kind: BoardKind; period: string }>(
    `SELECT j.value ->> 'kind' AS kind, j.value ->> 'period' AS period FROM json_each(?) j
     WHERE NOT EXISTS (SELECT 1 FROM board b WHERE b.kind = j.value ->> 'kind' AND b.period = j.value ->> 'period')`,
    JSON.stringify(closed),
  )
  if (missing.length === 0) return

  const boards: { kind: BoardKind; period: string; players: number }[] = []
  const winners: { kind: BoardKind; period: string; deviceId: string; score: number; ms: number }[] = []
  for (const kind of KINDS) {
    const periods = missing.filter((m) => m.kind === kind).map((m) => m.period).sort()
    if (periods.length === 0) continue
    const entries = await entriesBetween(ctx, 'public', kind, periods[0], lastDayOf(kind, periods.at(-1)!))
    for (const period of periods) {
      const closing = closesAt(ctx, kind, period)
      // Joining after a board closed can't win it, nor can anyone win one from before the release (R3).
      const ranked = rankEntries(entries.filter((e) => periodOf(kind, e.day) === period && e.joinedAt < closing))
      boards.push({ kind, period, players: ranked.length })
      for (const e of ranked) if (e.rank === 1) winners.push({ kind, period, deviceId: e.deviceId, score: e.score, ms: e.ms })
    }
  }

  const now = ctx.now()
  const badge = ctx.config.badges.find((b) => b.rule === 'boardFirst')
  const { db } = ctx
  await db.batch([
    db.prepare(
      `INSERT INTO board_winner (kind, period, device_id, score, ms)
       SELECT j.value ->> 'kind', j.value ->> 'period', d.id, j.value ->> 'score', j.value ->> 'ms'
       FROM json_each(?) j JOIN device d ON d.id = j.value ->> 'deviceId'
       WHERE NOT EXISTS (SELECT 1 FROM board b WHERE b.kind = j.value ->> 'kind' AND b.period = j.value ->> 'period')`,
      JSON.stringify(winners),
    ),
    db.prepare(
      `INSERT INTO board (kind, period, players, closed_at)
       SELECT value ->> 'kind', value ->> 'period', value ->> 'players', ? FROM json_each(?) WHERE true ON CONFLICT DO NOTHING`,
      now,
      JSON.stringify(boards),
    ),
    ...(badge
      ? [
          // From the recorded result, not this request's. Not announced yet: the start screen does that once.
          db.prepare(
            `INSERT INTO badge_award (device_id, badge_id, round_id, awarded_at, announced)
             SELECT w.device_id, ?, NULL, ?, 0 FROM json_each(?) j
             JOIN board b ON b.kind = j.value ->> 'kind' AND b.period = j.value ->> 'period'
             JOIN board_winner w ON w.kind = b.kind AND w.period = b.period
             WHERE b.players >= ? ON CONFLICT DO NOTHING`,
            badge.id,
            now,
            JSON.stringify(boards),
            badge.n ?? 1,
          ),
        ]
      : []),
  ])
}

/** The winner of the public board before `period`. Players who have left it since aren't named. */
async function previousWinner(ctx: Ctx, kind: BoardKind, period: string): Promise<BoardView['previous']> {
  const rows = await ctx.db.all<{ name: string; score: number }>(
    `SELECT p.name, w.score FROM board_winner w JOIN player p ON p.device_id = w.device_id
     WHERE w.kind = ? AND w.period = ? AND p.name IS NOT NULL AND p.public = 1 ORDER BY p.name`,
    kind,
    periodBefore(kind, period),
  )
  return rows.length === 0 ? null : { names: rows.map((r) => r.name), score: rows[0].score }
}

/** The same for a group. Nothing records it, so it is worked out from the rounds of whoever is in the group now. */
async function previousInGroup(ctx: Ctx, group: string, kind: BoardKind, period: string): Promise<BoardView['previous']> {
  const first = (await boardOf(ctx, { group }, kind, periodBefore(kind, period))).filter((e) => e.rank === 1)
  return first.length === 0 ? null : { names: first.map((e) => e.name), score: first[0].score }
}

/** POST /v1/board: the open board, 100 rows at a time from `from`. With `group`, that group's, for its members only. */
export async function viewBoard(ctx: Ctx, deviceId: string, body: Record<string, unknown>): Promise<BoardView> {
  const { kind } = body
  const from = body.from === undefined ? 0 : int(body.from)
  if ((kind !== 'daily' && kind !== 'survival') || from === null || from < 0) throw new ApiError(400, 'bad-request')
  let scope: Scope = 'public'
  if (body.group !== undefined) {
    const group = (await playerOf(ctx, deviceId)).groups.find((g) => g.id === body.group)
    if (!group) throw new ApiError(404, 'group-gone')
    scope = { group: group.id }
  }
  await settleBoards(ctx)
  const period = periodOf(kind, todayOf(ctx))
  const [ranked, previous, progress] = await Promise.all([
    openBoard(ctx, scope, kind),
    scope === 'public' ? previousWinner(ctx, kind, period) : previousInGroup(ctx, scope.group, kind, period),
    kind === 'survival' ? ctx.db.progress(deviceId) : null,
  ])
  const members = scope === 'public' ? [] : await ctx.db.all<{ id: number; device_id: string }>('SELECT id, device_id FROM group_member WHERE group_id = ?', scope.group)
  const refOf = new Map(members.map((m) => [m.device_id, m.id]))
  const mine = ranked.find((e) => e.deviceId === deviceId)
  return {
    kind,
    period,
    closesAt: closesAt(ctx, kind, period),
    rows: ranked
      .slice(from, from + PAGE)
      .map((e) => ({ rank: e.rank, name: e.name, score: e.score, ms: e.ms, you: e.deviceId === deviceId, ...(scope !== 'public' && { ref: refOf.get(e.deviceId) }) })),
    more: ranked.length > from + PAGE,
    you: mine ? { rank: mine.rank, score: mine.score, ms: mine.ms } : null,
    best: progress?.best_survival ?? null,
    previous,
  }
}

/**
 * `counts` is false for a daily finished after its board closed. `rank` is the player's place now on the
 * public board, or null if they aren't on it. `groups` holds their place in each group.
 */
export type BoardResult = { kind: BoardKind; counts: boolean; rank: number | null; groups: (GroupRef & { rank: number })[] }

/** What a round's results say about its board: null for Classic, for a filtered run, and once that board has closed. */
export async function boardResult(ctx: Ctx, round: RoundRow): Promise<BoardResult | null> {
  if (round.mode === 'classic' || round.filter_json !== null || round.day === null) return null
  const kind = round.mode
  if (kind === 'daily' && round.day !== round.daily_date) return { kind, counts: false, rank: null, groups: [] }
  if (periodOf(kind, round.day) !== periodOf(kind, todayOf(ctx))) return null
  const player = await playerOf(ctx, round.device_id)
  const place = async (scope: Scope) => (await openBoard(ctx, scope, kind)).find((e) => e.deviceId === round.device_id)?.rank ?? null
  const [rank, ...inGroups] = await Promise.all([
    player.public ? place('public') : null,
    ...(player.nickname === null ? [] : player.groups.map((g) => place({ group: g.id }))),
  ])
  return { kind, counts: true, rank, groups: inGroups.flatMap((r, i) => (r === null ? [] : [{ ...player.groups[i], rank: r }])) }
}
