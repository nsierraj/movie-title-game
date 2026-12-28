// SQL for the owner's commands (specs/002-progression-survival/contracts/owner-tools.md), apart from
// scripts/owner.ts so the Worker tests can run the same text against a local database.
// `wrangler d1 execute` has no bound parameters, so each value is checked against a strict pattern
// that allows no quote, space or semicolon before it goes into the SQL.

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

/** Every other table references device with ON DELETE CASCADE, and D1 enforces foreign keys. */
export function deleteDeviceSql(deviceId: string): string {
  return `DELETE FROM device WHERE id = ${id(deviceId)}`
}

export type ExitTestRow = { device_id: string; created_at: string; days: number }

/** Distinct days with a finished round, per device. `exclude` holds the starts of device IDs. */
export function exitTestSql(since: string, exclude: string[]): string {
  const from = day(since)
  const skip = exclude.map((prefix) => ` AND substr(p.device_id, 1, ${prefix.length}) <> ${id(prefix)}`).join('')
  return `SELECT p.device_id, d.created_at, COUNT(DISTINCT p.day) AS days
    FROM play_day p JOIN device d ON d.id = p.device_id
    WHERE p.day >= ${from} AND p.day < date(${from}, '+${EXIT_TEST_DAYS} days')${skip}
    GROUP BY p.device_id ORDER BY days DESC, d.created_at`
}
