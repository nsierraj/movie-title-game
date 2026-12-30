// The owner's commands: reports, data export and deletion, and the exit test. They run on the
// owner's computer with their own `npx wrangler login`; the Worker has no admin route (research R11).
// Contract: specs/002-progression-survival/contracts/owner-tools.md
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'
import { parse } from 'yaml'
import { easternDay } from '../server/day.ts'
import { INVITE_LENGTH, newCode } from '../src/game/recovery.ts'
import type { GameConfig, MovieRecord } from '../src/game/types.ts'
import {
  confirmSql,
  dailyDatesSql,
  dailyRegularsSql,
  deleteDeviceSql,
  deleteGroupSql,
  deviceSql,
  dismissSql,
  EXIT_TEST_DAYS,
  exitTestSql,
  groupMembersSql,
  groupSql,
  groupsSql,
  joinedSql,
  nicknameSql,
  nicknamesSql,
  openReportsSql,
  playerSql,
  removeMemberSql,
  removeNicknameSql,
  renameGroupSql,
  reportSql,
  unblockSql,
  type DailyDateRow,
  type DeviceRow,
  type ExitTestRow,
  type GroupRow,
  type NicknameRow,
  type OpenReport,
  type ReportRow,
} from './owner-sql.ts'

const DB = 'ntwic'
const USAGE = `Usage: npm run owner -- <command> [--local] [--yes]

  reports                         List open reports
  confirm <reportId>              Mark a report confirmed and award Film Critic to its device
  dismiss <reportId>              Mark a report dismissed
  delete-device <deviceId>        Delete everything stored for a device (full ID; the browser
                                  keeps it in localStorage as ntwic.v1.device)
  nicknames                       List leaderboard nicknames and blocked devices
  remove-nickname <nickname>      Take a nickname off the leaderboards; progress stays
            [--block]             Also stop that device from joining again
  unblock-device <deviceId>       Let a blocked device join again
  groups                          List the private groups and who is in each
  rename-group <groupId> <name>   Change a group's name
  remove-member <groupId> <nickname>  Take a player out of a group and change its invite
  delete-group <groupId>          Delete a group; nobody loses scores or badges
  export [--out file]             Save a full copy of the database
  exit-test --since YYYY-MM-DD    Count the days each device played in the ${EXIT_TEST_DAYS} days from that date
            [--exclude <id start>]  Leave out a device; can be repeated
  daily-stats --since YYYY-MM-DD  Who played each daily challenge from that date
            [--exclude <id start>]

  --local  Use the local development database instead of the live one
  --yes    Don't ask for confirmation`

const root = resolve(import.meta.dirname, '..')

/** An expected problem: shown without a stack trace. */
class Stop extends Error {}

function readArgs() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        local: { type: 'boolean', default: false },
        yes: { type: 'boolean', default: false },
        block: { type: 'boolean', default: false },
        out: { type: 'string' },
        since: { type: 'string' },
        exclude: { type: 'string', multiple: true, default: [] },
      },
    })
  } catch (err) {
    throw new Stop(`${(err as Error).message}\n\n${USAGE}`)
  }
}

function wrangler(args: string[], capture: boolean): string {
  const res = spawnSync('npx', ['wrangler', ...args], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['inherit', capture ? 'pipe' : 'inherit', 'inherit'],
    maxBuffer: 64 * 1024 * 1024,
  })
  if (res.error) throw new Stop(`Could not run wrangler: ${res.error.message}`)
  if (res.status !== 0) throw new Stop(`wrangler failed.${res.stdout ? `\n${res.stdout.trim()}` : ''}`)
  return res.stdout ?? ''
}

async function main() {
  const { values: opts, positionals } = readArgs()
  const [command, target, ...rest] = positionals
  const second = command === 'rename-group' || command === 'remove-member' ? rest.shift() : undefined
  const extra = rest
  const where = opts.local ? '--local' : '--remote'

  /** Run the statements and return the last one's rows. */
  function query<T>(sql: string | string[]): T[] {
    const text = [sql].flat().join(';\n')
    const out = wrangler(['d1', 'execute', DB, where, '--json', '--yes', '--command', text], true)
    const results = JSON.parse(out.slice(out.indexOf('['))) as { results: T[] }[]
    return results.at(-1)?.results ?? []
  }

  async function confirmed(question: string): Promise<boolean> {
    if (opts.yes) return true
    if (!process.stdin.isTTY) throw new Stop('Nothing changed. Run this in a terminal, or pass --yes.')
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    const reply = await rl.question(`${question} [y/N] `)
    rl.close()
    if (/^y(es)?$/i.test(reply.trim())) return true
    console.log('Nothing changed.')
    return false
  }

  function needTarget(name: string): string {
    if (!target) throw new Stop(`Missing ${name}.\n\n${USAGE}`)
    return target
  }

  function needGroup(): GroupRow {
    const groupId = needTarget('<groupId>')
    const [group] = query<GroupRow>(groupSql(groupId))
    if (!group) throw new Stop(`No group ${groupId}. This command needs the full ID.`)
    return group
  }

  function printGroup(g: GroupRow) {
    const members = query<{ name: string | null }>(groupMembersSql(g.id)).map((m) => m.name ?? '(no nickname)')
    console.log(`${g.id}  ${g.name}  since ${dayOf(g.created_at)}\n  ${members.join(', ')}`)
  }

  async function resolveReport(status: 'confirmed' | 'dismissed') {
    const reportId = needTarget('<reportId>')
    const [report] = query<ReportRow>(reportSql(reportId))
    if (!report) throw new Stop(`No report ${reportId}.`)
    if (report.status !== 'open') throw new Stop(`Report ${reportId} is already ${report.status}.`)
    console.log(`${movieLine(report.movie_id)}\n  ${reportLine(report)}`)
    if (!(await confirmed(`Mark this report ${status}?`))) return
    const write = status === 'confirmed' ? confirmSql(reportId) : [dismissSql(reportId)]
    const [after] = query<ReportRow>([...write, reportSql(reportId)])
    if (after?.status !== status) throw new Stop(`Report ${reportId} was not updated.`)
    console.log(`Report ${reportId} is ${status}.`)
    if (status === 'confirmed') {
      console.log(`The player sees the Film Critic badge at their next visit.\nNow fix ${report.movie_id} in catalog/movies.yaml, run \`npm run catalog\`, and release.`)
    }
  }

  if (extra.length > 0) throw new Stop(`Unexpected: ${extra.join(' ')}\n\n${USAGE}`)

  switch (command) {
    case 'reports': {
      const reports = query<OpenReport>(openReportsSql())
      if (reports.length === 0) console.log('No open reports.')
      for (const r of reports) {
        const devices = r.devices === 1 ? '1 device' : `${r.devices} devices`
        console.log(`${r.id}  ${movieLine(r.movie_id)}\n  ${reportLine(r)}; movie reported by ${devices}`)
      }
      return
    }
    case 'confirm':
      return resolveReport('confirmed')
    case 'dismiss':
      return resolveReport('dismissed')
    case 'delete-device': {
      const deviceId = needTarget('<deviceId>')
      const [device] = query<DeviceRow>(deviceSql(deviceId))
      if (!device) throw new Stop(`No device ${deviceId}. This command needs the full ID.`)
      console.log(`Device ${deviceId}: first seen ${dayOf(device.created_at)}, rounds: ${device.rounds}, reports: ${device.reports}`)
      if (!(await confirmed('Delete everything stored for this device? This cannot be undone.'))) return
      const left = query<DeviceRow>([...deleteDeviceSql(deviceId), deviceSql(deviceId)])
      if (left.length > 0) throw new Stop('The device was not deleted.')
      console.log('Deleted.')
      return
    }
    case 'nicknames': {
      const rows = query<NicknameRow>(nicknamesSql())
      if (rows.length === 0) console.log('No nicknames yet.')
      for (const r of rows) {
        // A blocked device shows its full ID, which unblock-device needs.
        if (r.name !== null) console.log(`  ${r.name}  ${r.device_id.slice(0, 8)}  joined ${dayOf(r.joined_at!)}`)
        else console.log(`  (blocked)  ${r.device_id}`)
      }
      const [week] = query<{ devices: number; joined: number }>(joinedSql())
      console.log(`Active in the last 7 days: ${week.devices} devices, ${week.joined} with a nickname.`)
      return
    }
    case 'remove-nickname': {
      const name = needTarget('<nickname>')
      const [player] = query<NicknameRow>(nicknameSql(name))
      if (!player) throw new Stop(`No nickname like ${name}.`)
      console.log(`${player.name}: device ${player.device_id.slice(0, 8)}, joined ${dayOf(player.joined_at!)}`)
      if (!(await confirmed(`Take ${player.name} off the leaderboards${opts.block ? ' and block the device' : ''}?`))) return
      const left = query<NicknameRow>([removeNicknameSql(name, opts.block), nicknameSql(name)])
      if (left.length > 0) throw new Stop('The nickname was not removed.')
      console.log(opts.block ? `Removed and blocked. To undo the block: unblock-device ${player.device_id}` : 'Removed. The player can choose another.')
      return
    }
    case 'unblock-device': {
      const deviceId = needTarget('<deviceId>')
      const [player] = query<NicknameRow>([unblockSql(deviceId), playerSql(deviceId)])
      if (!player) throw new Stop(`Device ${deviceId} never joined the leaderboards.`)
      console.log('That device can join the leaderboards.')
      return
    }
    case 'groups': {
      const groups = query<GroupRow>(groupsSql())
      if (groups.length === 0) console.log('No groups yet.')
      for (const g of groups) printGroup(g)
      return
    }
    case 'rename-group': {
      const group = needGroup()
      if (!second) throw new Stop(`Missing <name>. Put a name with spaces in quotes.\n\n${USAGE}`)
      const sql = renameGroupSql(group.id, second, readYaml<GameConfig>('config/game.yaml'))
      if (!(await confirmed(`Change "${group.name}" to "${second}"?`))) return
      printGroup(query<GroupRow>([sql, groupSql(group.id)])[0])
      return
    }
    case 'remove-member': {
      const group = needGroup()
      if (!second) throw new Stop(`Missing <nickname>.\n\n${USAGE}`)
      const invite = newCode((n) => crypto.getRandomValues(new Uint8Array(n)), INVITE_LENGTH)
      if (!(await confirmed(`Take ${second} out of "${group.name}" and change its invite?`))) return
      const [after] = query<GroupRow>([...removeMemberSql(group.id, second, invite), groupSql(group.id)])
      if (after?.members === group.members) throw new Stop(`Nobody called ${second} is in that group.`)
      console.log(after ? 'Removed. The old invite no longer works.' : 'Removed. Nobody was left, so the group is gone.')
      return
    }
    case 'delete-group': {
      const group = needGroup()
      printGroup(group)
      if (!(await confirmed('Delete this group?'))) return
      if (query<GroupRow>([deleteGroupSql(group.id), groupSql(group.id)]).length > 0) throw new Stop('The group was not deleted.')
      console.log('Deleted.')
      return
    }
    case 'export': {
      const file = resolve(root, opts.out ?? `exports/ntwic-${dayOf(new Date().toISOString())}.sql`)
      if (existsSync(file)) throw new Stop(`${file} already exists. Pass --out with another name.`)
      if (!opts.local) console.log('The game cannot reach its database while the export runs. Pick a quiet hour.')
      if (!(await confirmed(`Export to ${file}?`))) return
      mkdirSync(dirname(file), { recursive: true })
      wrangler(['d1', 'export', DB, where, '--skip-confirmation', '--output', file], false)
      console.log(`Saved ${file}. It holds full device IDs, so keep it private.`)
      return
    }
    case 'exit-test': {
      if (!opts.since) throw new Stop(`Missing --since.\n\n${USAGE}`)
      const rows = query<ExitTestRow>(exitTestSql(opts.since, opts.exclude))
      const last = new Date(Date.parse(opts.since) + (EXIT_TEST_DAYS - 1) * 86_400_000).toISOString().slice(0, 10)
      console.log(`Devices with a finished round from ${opts.since} to ${last}:`)
      for (const r of rows) console.log(`  ${r.device_id.slice(0, 8)}  first seen ${dayOf(r.created_at)}  days played: ${r.days}`)
      console.log(`Played on 2 or more days: ${rows.filter((r) => r.days >= 2).length} of ${rows.length} devices.`)
      if (dayOf(new Date().toISOString()) <= last) console.log(`The window is still open: it ends after ${last}.`)
      console.log('One person can have several devices. Match them to players before recording the result.')
      return
    }
    case 'daily-stats': {
      if (!opts.since) throw new Stop(`Missing --since.\n\n${USAGE}`)
      const rows = query<DailyDateRow>(dailyDatesSql(opts.since, opts.exclude))
      if (rows.length === 0) console.log(`No daily challenge played since ${opts.since}.`)
      for (const r of rows) console.log(`  ${r.date}  started: ${r.started}  finished: ${r.finished}  average right: ${r.average ?? '-'}`)
      const [regulars] = query<{ devices: number }>(dailyRegularsSql(opts.since, opts.exclude))
      console.log(`Finished 3 or more in the 7 days from ${opts.since}: ${regulars.devices} devices.`)
      return
    }
    default:
      throw new Stop(command ? `Unknown command: ${command}\n\n${USAGE}` : USAGE)
  }
}

const readYaml = <T>(path: string) => parse(readFileSync(resolve(root, path), 'utf8')) as T

/** The day the game counts: US Eastern, from config. */
function dayOf(iso: string): string {
  timeZone ??= readYaml<GameConfig>('config/game.yaml').dayTimeZone
  return easternDay(iso, timeZone)
}
let timeZone: string | undefined

function movieLine(movieId: string): string {
  movies ??= readYaml<MovieRecord[]>('catalog/movies.yaml')
  const movie = movies.find((m) => m.id === movieId)
  return movie ? `${movie.titles.mexico} / ${movie.titles.original} (${movieId})` : `${movieId} (not in catalog/movies.yaml)`
}
let movies: MovieRecord[] | undefined

function reportLine(r: { start_lang: 'en' | 'es'; created_at: string }): string {
  return `Started in ${r.start_lang === 'en' ? 'English' : 'Spanish'}, reported ${dayOf(r.created_at)}`
}

try {
  await main()
} catch (err) {
  // Bad IDs and dates from owner-sql.ts are plain Errors with a readable message.
  console.error(err instanceof Error ? err.message : err)
  process.exitCode = 1
}
