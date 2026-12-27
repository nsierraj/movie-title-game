// Build-time only. The release check, RC-01 to RC-11: contracts/release-check.md.
import { buildChoiceOptions } from '../game/choices.ts'
import { DIFFICULTIES, type GameConfig, type Issue, type MovieRecord, type PlayableMovie } from '../game/types.ts'
import { CatalogSchema, GameConfigSchema } from './schema.ts'

export type LocaleKeys = { en: readonly string[]; es: readonly string[] }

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

export function runReleaseCheck(rawRecords: unknown, rawConfig: unknown, localeKeys: LocaleKeys): ReleaseCheckResult {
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

  // RC-02: enough approved records.
  if (approved.length < cfg.release.minApproved) {
    error('RC-02', `${approved.length} approved; need ${cfg.release.minApproved}`)
  }

  for (const r of approved) {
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

  // RC-10: each difficulty can fill its share of the mix on its own.
  for (const d of DIFFICULTIES) {
    const have = approved.filter((r) => r.difficulty === d).length
    const want = cfg.classic.mix[d]
    if (have < want) {
      warnings.push({ level: 'warning', code: 'RC-10', message: `${have} approved ${d}; the mix asks for ${want}, so rounds will borrow` })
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
