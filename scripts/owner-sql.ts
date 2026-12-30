// SQL for the owner's commands (specs/002-progression-survival/contracts/owner-tools.md), apart from
// scripts/owner.ts so the Worker tests can run the same text against a local database.
// `wrangler d1 execute` has no bound parameters, so each value is checked against a strict pattern
// that allows no quote, space or semicolon before it goes into the SQL.

import { cleanName, nicknameKey } from '../src/game/nickname.ts'
import type { GameConfig } from '../src/game/types.ts'

/** The badge for a confirmed report (rule `reportConfirmed` in config/game.yaml). */
export const FILM_CRITIC = 'film-critic'

/** Days in the exit test (SC-001), counting the day the link was sent. */
export const EXIT_TEST_DAYS = 14

const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"

function id(value: string): string {
  if (!/^[A-Za-z0-9-]{6,40}$/.test(value)) throw new Error(`Not a valid ID: ${JSON.stringify(value)}`)
  return `'${value}'`
}

function day(value: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null
  // The round trip catches dates like 2030-02-31.
  if (!date || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`Not a valid date (YYYY-MM-DD): ${JSON.stringify(value)}`)
  }
  return `'${value}'`
}

export type OpenReport = { id: string; movie_id: string; start_lang: 'en' | 'es'; created_at: string; devices: number }

export function openReportsSql(): string {
  return `SELECT id, movie_id, start_lang, created_at,
    (SELECT COUNT(*) FROM report same WHERE same.movie_id = report.movie_id) AS devices
    FROM report WHERE status = 'open' ORDER BY movie_id, created_at`
}

export type ReportRow = {
  id: string
  movie_id: string
  start_lang: 'en' | 'es'
  created_at: string
  status: 'open' | 'confirmed' | 'dismissed'
  resolved_at: string | null
}

export function reportSql(reportId: string): string {
  return `SELECT id, movie_id, start_lang, created_at, status, resolved_at FROM report WHERE id = ${id(reportId)}`
}

/** The award comes first and needs the report open, so a run cut off in between can be repeated. */
export function confirmSql(reportId: string): string[] {
  return [
    `INSERT INTO badge_award (device_id, badge_id, round_id, awarded_at, announced)
     SELECT device_id, '${FILM_CRITIC}', NULL, ${NOW}, 0 FROM report WHERE id = ${id(reportId)} AND status = 'open'
     ON CONFLICT DO NOTHING`,
    resolveSql(reportId, 'confirmed'),
  ]
}

export function dismissSql(reportId: string): string {
  return resolveSql(reportId, 'dismissed')
}

function resolveSql(reportId: string, status: 'confirmed' | 'dismissed'): string {
  return `UPDATE report SET status = '${status}', resolved_at = ${NOW} WHERE id = ${id(reportId)} AND status = 'open'`
}

export type DeviceRow = { created_at: string; rounds: number; reports: number }

export function deviceSql(deviceId: string): string {
  return `SELECT created_at,
    (SELECT COUNT(*) FROM round WHERE device_id = device.id) AS rounds,
    (SELECT COUNT(*) FROM report WHERE device_id = device.id) AS reports
    FROM device WHERE id = ${id(deviceId)}`
}

/**
 * Every other table references device with ON DELETE CASCADE, and D1 enforces foreign keys. A group has no
 * device of its own, so one left without members goes in a second statement.
 */
export function deleteDeviceSql(deviceId: string): string[] {
  return [`DELETE FROM device WHERE id = ${id(deviceId)}`, 'DELETE FROM player_group WHERE id NOT IN (SELECT group_id FROM group_member)']
}

export type ExitTestRow = { device_id: string; created_at: string; days: number }

/** Distinct days with a finished round, per device. `exclude` holds the starts of device IDs. */
export function exitTestSql(since: string, exclude: string[]): string {
  const from = day(since)
  return `SELECT r.device_id, d.created_at, COUNT(DISTINCT r.day) AS days
    FROM round r JOIN device d ON d.id = r.device_id
    WHERE r.status IN ('finished', 'completed')
      AND r.day >= ${from} AND r.day < date(${from}, '+${EXIT_TEST_DAYS} days')${skip(exclude)}
    GROUP BY r.device_id ORDER BY days DESC, d.created_at`
}

/** Leaves out devices whose ID starts with any of these. The query must call the round table `r`. */
function skip(exclude: string[]): string {
  return exclude.map((prefix) => ` AND substr(r.device_id, 1, ${prefix.length}) <> ${id(prefix)}`).join('')
}

export type DailyDateRow = { date: string; started: number; finished: number; average: number | null }

/** Per challenge date from --since: devices that started and finished it, and their average right. */
export function dailyDatesSql(since: string, exclude: string[]): string {
  return `SELECT r.daily_date AS date, COUNT(*) AS started, SUM(r.status = 'finished') AS finished,
    ROUND(AVG(CASE WHEN r.status = 'finished' THEN r.correct END), 1) AS average
    FROM round r WHERE r.daily_date >= ${day(since)}${skip(exclude)} GROUP BY r.daily_date ORDER BY r.daily_date`
}

/** Devices that finished 3 or more dailies in the 7 dates from --since (003 SC-010). */
export function dailyRegularsSql(since: string, exclude: string[]): string {
  const from = day(since)
  return `SELECT COUNT(*) AS devices FROM (SELECT r.device_id FROM round r
    WHERE r.status = 'finished' AND r.daily_date >= ${from} AND r.daily_date < date(${from}, '+7 days')${skip(exclude)}
    GROUP BY r.device_id HAVING COUNT(*) >= 3)`
}

export type NicknameRow = { device_id: string; name: string | null; joined_at: string | null; blocked: 0 | 1 }

/** Nicknames on the boards, then blocked devices. */
export function nicknamesSql(): string {
  return `SELECT device_id, name, joined_at, blocked FROM player WHERE name IS NOT NULL OR blocked = 1
    ORDER BY blocked, name`
}

/** Devices seen in the last 7 days, and how many of them have a nickname (004 SC-010). */
export function joinedSql(): string {
  return `SELECT COUNT(*) AS devices, COUNT(p.name) AS joined FROM device d LEFT JOIN player p ON p.device_id = d.id
    WHERE d.last_seen_at >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-7 days')`
}

/** The key holds only a-z and 0-9, so it is safe inside the SQL. */
function nickname(name: string): string {
  const key = nicknameKey(name)
  if (key === '') throw new Error(`Not a valid nickname: ${JSON.stringify(name)}`)
  return `'${key}'`
}

export function nicknameSql(name: string): string {
  return `SELECT device_id, name, joined_at, blocked FROM player WHERE key = ${nickname(name)}`
}

/** Off every board, with progress untouched. `block` also stops the device from joining again. */
export function removeNicknameSql(name: string, block: boolean): string {
  return `UPDATE player SET name = NULL, key = NULL, joined_at = NULL${block ? ', blocked = 1' : ''} WHERE key = ${nickname(name)}`
}

export function unblockSql(deviceId: string): string {
  return `UPDATE player SET blocked = 0 WHERE device_id = ${id(deviceId)}`
}

export function playerSql(deviceId: string): string {
  return `SELECT device_id, name, joined_at, blocked FROM player WHERE device_id = ${id(deviceId)}`
}

export type GroupRow = { id: string; name: string; created_at: string; members: number }

export function groupsSql(): string {
  return `SELECT id, name, created_at, (SELECT COUNT(*) FROM group_member m WHERE m.group_id = g.id) AS members
    FROM player_group g ORDER BY created_at`
}

export function groupSql(groupId: string): string {
  return `SELECT * FROM (${groupsSql()}) WHERE id = ${id(groupId)}`
}

/** Who has been in it longest, and so manages it, comes first. */
export function groupMembersSql(groupId: string): string {
  return `SELECT p.name, m.device_id FROM group_member m LEFT JOIN player p ON p.device_id = m.device_id
    WHERE m.group_id = ${id(groupId)} ORDER BY m.id`
}

export function renameGroupSql(groupId: string, name: string, config: GameConfig): string {
  // Only letters, digits, spaces and - . ' get past cleanName.
  const clean = cleanName(name, config.groups)
  if (clean === null) throw new Error(`Not a valid group name: ${JSON.stringify(name)}`)
  return `UPDATE player_group SET name = '${clean.replaceAll("'", "''")}' WHERE id = ${id(groupId)}`
}

/** Also replaces the invite, so that member can't come back with it. Nobody by that name: nothing changes. */
export function removeMemberSql(groupId: string, name: string, newInvite: string): string[] {
  const member = `group_id = ${id(groupId)} AND device_id = (SELECT device_id FROM player WHERE key = ${nickname(name)})`
  return [
    `UPDATE player_group SET code = ${id(newInvite)} WHERE id = ${id(groupId)} AND EXISTS (SELECT 1 FROM group_member WHERE ${member})`,
    `DELETE FROM group_member WHERE ${member}`,
    `DELETE FROM player_group WHERE id = ${id(groupId)} AND NOT EXISTS (SELECT 1 FROM group_member WHERE group_id = ${id(groupId)})`,
  ]
}

export function deleteGroupSql(groupId: string): string {
  return `DELETE FROM player_group WHERE id = ${id(groupId)}`
}
