// Build-time only. The release check: specs/001-classic-mode-prototype/contracts/release-check.md,
// with the step 2 changes in specs/002-progression-survival/contracts/release-check.md.
import { buildChoiceOptions } from '../game/choices.ts'
import { decadesOf } from '../game/filter.ts'
import { DIFFICULTIES, type GameConfig, type Issue, type MovieRecord, type PlayableMovie } from '../game/types.ts'
import { checkConfigRules } from './config-rules.ts'
import { CatalogSchema, GameConfigSchema } from './schema.ts'

export type LocaleKeys = { en: readonly string[]; es: readonly string[] }

export type ReleaseCheckOptions = {
  /** Fixture builds only: RC-02 becomes a warning labeled "(fixture only)". Nothing else changes. */
  fixture?: boolean
}

export type ReleaseCheckResult = {
  errors: Issue[]
  warnings: Issue[]
  summary: string
  /** Approved records projected to PlayableMovie; null when any error was found. */
  playable: PlayableMovie[] | null
  config: GameConfig | null
}

/** `ERROR RC-05 home-alone-1990 [start=es] message` (WARN is padded to the same width). */
export function formatIssue(i: Issue): string {
  const level = i.level === 'error' ? 'ERROR' : 'WARN '
  const parts = [level, i.code]
  if (i.id) parts.push(i.id)
  if (i.start) parts.push(`[start=${i.start}]`)
  parts.push(i.message)
  return parts.join(' ')
}

export function toPlayable(r: MovieRecord): PlayableMovie {
  return {
    id: r.id,
    year: r.year,
    genre: r.genre,
    difficulty: r.difficulty,
    rating: r.rating,
    titles: r.titles,
    alsoValid: r.alsoValid,
    startEn: r.startEn,
    startEs: r.startEs,
    pinned: r.pinned,
  }
}

function summarize(approved: MovieRecord[], errors: number, warnings: number): string {
  const count = (d: string) => approved.filter((r) => r.difficulty === d).length
  const mark = errors > 0 ? '✘' : '✔'
  const mix = DIFFICULTIES.map((d) => `${count(d)} ${d}`).join(', ')
  return `${mark} ${approved.length} approved (${mix}) · ${errors} errors · ${warnings} warnings`
}

export function runReleaseCheck(
  rawRecords: unknown,
  rawConfig: unknown,
  localeKeys: LocaleKeys,
  options: ReleaseCheckOptions = {},
): ReleaseCheckResult {
  const errors: Issue[] = []
  const warnings: Issue[] = []
  const error = (code: Issue['code'], message: string, id?: string) =>
    errors.push({ level: 'error', code, message, ...(id ? { id } : {}) })

  // RC-01: schemas.
  const catalog = CatalogSchema.safeParse(rawRecords)
  const config = GameConfigSchema.safeParse(rawConfig)
  if (!catalog.success) {
    for (const issue of catalog.error.issues) error('RC-01', `catalog ${issue.path.join('.')}: ${issue.message}`)
  }
  if (!config.success) {
    for (const issue of config.error.issues) error('RC-01', `config ${issue.path.join('.')}: ${issue.message}`)
  }
  if (!catalog.success || !config.success) {
    return { errors, warnings, summary: summarize([], errors.length, 0), playable: null, config: null }
  }

  const cfg = config.data
  const approved = catalog.data.filter((r) => r.status === 'approved')

  // RC-02: enough approved records in each difficulty.
  for (const d of DIFFICULTIES) {
    const have = approved.filter((r) => r.difficulty === d).length
    const need = cfg.release.minPerDifficulty[d]
    if (have >= need) continue
    const message = `${d}: ${have} approved, ${need} required (short ${need - have})`
    if (options.fixture) warnings.push({ level: 'warning', code: 'RC-02', message: `(fixture only) ${message}` })
    else error('RC-02', message)
  }

  // RC-12: the step 2 config rules, including the published 2,825 and 950 totals.
  for (const message of checkConfigRules(cfg, localeKeys)) error('RC-12', message)

  // RC-13: the decade filters cover the catalog, and each has enough movies to play (005 FR-008).
  for (const d of cfg.filters.decades) {
    const have = approved.filter((r) => decadesOf(r.year, cfg).includes(d.id)).length
    if (have >= cfg.filters.minMovies) continue
    const message = `decade ${d.id}: ${have} approved, ${cfg.filters.minMovies} required`
    if (options.fixture) warnings.push({ level: 'warning', code: 'RC-13', message: `(fixture only) ${message}` })
    else error('RC-13', message)
  }

  for (const r of approved) {
    const groups = decadesOf(r.year, cfg).length
    if (groups !== 1) error('RC-13', `${r.year} is in ${groups} filters.decades groups, not 1`, r.id)

    // RC-03: two sources for every approved record.
    if (r.sources.length < 2) error('RC-03', `${r.sources.length} source(s); approved records need 2`, r.id)

    // RC-09: the genre label exists in both locale files.
    const key = `genre.${r.genre}`
    for (const lang of ['en', 'es'] as const) {
      if (!localeKeys[lang].includes(key)) error('RC-09', `genre key "${key}" missing from ${lang} locale`, r.id)
    }

    // RC-04 to RC-08 and RC-11, in both starting languages.
    for (const start of ['en', 'es'] as const) {
      const built = buildChoiceOptions(r, start, cfg)
      errors.push(...built.errors)
      warnings.push(...built.warnings)
    }
  }

  const ok = errors.length === 0
  return {
    errors,
    warnings,
    summary: summarize(approved, errors.length, warnings.length),
    playable: ok ? approved.map(toPlayable) : null,
    config: ok ? cfg : null,
  }
}
