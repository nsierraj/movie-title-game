// What the browser keeps (specs/002-progression-survival/data-model.md "Removed from the browser").
// Progress lives on the server now; the browser keeps only its settings and device ID.
import { NO_FILTER, RATINGS, type FilterChoice } from '../game/filter.ts'
import type { StartLanguage } from '../game/types.ts'

const LANGUAGE_KEY = 'ntwic.v1.language'
/** The last round whose results this browser displayed, so a resume never shows them twice. */
const RESULTS_SHOWN_KEY = 'ntwic.v1.resultsShown'
/** Set once the player has said no to the leaderboard offer, which then shrinks to a link. */
const BOARD_DECLINED_KEY = 'ntwic.v1.boardDeclined'
/** '0' while a new player hasn't answered the welcome screen, '1' after. Absent for whoever played before it existed. */
const WELCOME_KEY = 'ntwic.v1.welcome'
/** The group whose board was open last; absent for the public one. */
const BOARD_GROUP_KEY = 'ntwic.v1.boardGroup'
const FILTERS_KEY = 'ntwic.v1.filters'
const SOUND_SETTING = 'ntwic.v1.sound'
const THEME_KEY = 'ntwic.v1.theme'
/** No longer used, deleted on first load: step 1's freshness map, and the mode played last. */
const LEGACY_KEYS = ['ntwic.v1.seen', 'ntwic.v1.mode']

export type Mode = 'classic' | 'survival'
export const THEMES = ['auto', 'light', 'dark'] as const
export type Theme = (typeof THEMES)[number]

/** Mirrors every write, so a storage that throws (some private modes) still works for the session. */
const memory = new Map<string, string>()

/** Test hook: forget the in-memory copy. */
export function _resetMemory(): void {
  memory.clear()
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function read(key: string): string | null {
  try {
    const value = storage()?.getItem(key)
    if (value !== null && value !== undefined) return value
  } catch {
    // fall through to memory
  }
  return memory.get(key) ?? null
}

export function write(key: string, value: string): void {
  memory.set(key, value)
  try {
    storage()?.setItem(key, value)
  } catch {
    // memory already holds it
  }
}

export function remove(key: string): void {
  memory.delete(key)
  try {
    storage()?.removeItem(key)
  } catch {
    // nothing to remove
  }
}

function parseJson(raw: string | null): unknown {
  if (raw === null) return undefined
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

/** The last starting language, or null when none is saved or the value is malformed. */
export function loadLanguage(): StartLanguage | null {
  const value = parseJson(read(LANGUAGE_KEY))
  return value === 'en' || value === 'es' ? value : null
}

export function saveLanguage(lang: StartLanguage): void {
  write(LANGUAGE_KEY, JSON.stringify(lang))
}

export function loadResultsShown(): string | null {
  return read(RESULTS_SHOWN_KEY)
}

export function saveResultsShown(roundId: string): void {
  write(RESULTS_SHOWN_KEY, roundId)
}

/** The last filters, without options that no longer exist. `decades` are the ids config offers now. */
export function loadFilters(decades: readonly string[]): FilterChoice {
  const saved = parseJson(read(FILTERS_KEY)) as Partial<Record<keyof FilterChoice, unknown>> | null | undefined
  const { decades: d, ratings: r } = saved ?? {}
  if (!Array.isArray(d) || !Array.isArray(r)) return NO_FILTER
  return { decades: decades.filter((x) => d.includes(x)), ratings: RATINGS.filter((x) => r.includes(x)) }
}

export function saveFilters(choice: FilterChoice): void {
  write(FILTERS_KEY, JSON.stringify(choice))
}

export function loadBoardDeclined(): boolean {
  return read(BOARD_DECLINED_KEY) === '1'
}

export function saveBoardDeclined(): void {
  write(BOARD_DECLINED_KEY, '1')
}

/** `isNew`: this browser has no player yet. */
export function loadWelcomeDue(isNew: boolean): boolean {
  const value = read(WELCOME_KEY)
  return value === null ? isNew : value === '0'
}

export function saveWelcome(state: 'due' | 'done'): void {
  write(WELCOME_KEY, state === 'due' ? '0' : '1')
}

export function loadBoardGroup(): string | null {
  return read(BOARD_GROUP_KEY)
}

export function saveBoardGroup(id: string | null): void {
  if (id === null) remove(BOARD_GROUP_KEY)
  else write(BOARD_GROUP_KEY, id)
}

/** Off until the player turns it on. */
export function loadSound(): boolean {
  return read(SOUND_SETTING) === '1'
}

export function saveSound(on: boolean): void {
  write(SOUND_SETTING, on ? '1' : '0')
}

/** Automatic until the player chooses. */
export function loadTheme(): Theme {
  const value = read(THEME_KEY)
  return value === 'light' || value === 'dark' ? value : 'auto'
}

export function saveTheme(theme: Theme): void {
  if (theme === 'auto') remove(THEME_KEY)
  else write(THEME_KEY, theme)
}

/** The server no longer has this browser's player: whoever plays here is new. Their settings stay. */
export function forgetPlayer(): void {
  ;[RESULTS_SHOWN_KEY, BOARD_DECLINED_KEY, BOARD_GROUP_KEY].forEach(remove)
  saveWelcome('due')
}

/** Delete step 1 keys the game no longer uses. Safe to call on every load. */
export function clearLegacy(): void {
  LEGACY_KEYS.forEach(remove)
}
