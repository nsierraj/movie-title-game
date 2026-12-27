// Choice building, shared by the game and the release check (research R5).
import { normalize } from './normalize.ts'
import { pick, shuffle, type Rng } from './random.ts'
import {
  SOURCE_TYPES,
  type Choice,
  type GameConfig,
  type Issue,
  type LangTag,
  type PlayableMovie,
  type SourceType,
  type StartLanguage,
} from './types.ts'

export type ChoiceOption = { text: string; types: SourceType[] }

export type ChoiceBuild = { options: ChoiceOption[]; errors: Issue[]; warnings: Issue[] }

type ConfigSubset = Pick<GameConfig, 'choices' | 'lengthWarning'>

/** The correct answer for a starting language: Mexican title from English, original from Spanish. */
export function correctTitle(movie: PlayableMovie, start: StartLanguage): string {
  return start === 'en' ? movie.titles.mexico : movie.titles.original
}

/** The language of the titles shown as choices. */
export function choiceLanguage(start: StartLanguage): 'en' | 'es' {
  return start === 'en' ? 'es' : 'en'
}

/** True when Spain kept the original title or shares Mexico's, so there is no Spain choice. */
export function spainHasNoOwnTitle(movie: PlayableMovie): boolean {
  return movie.titles.spain === null || normalize(movie.titles.spain) === normalize(movie.titles.mexico)
}

export function buildChoiceOptions(
  movie: PlayableMovie,
  start: StartLanguage,
  config: ConfigSubset,
): ChoiceBuild {
  const errors: Issue[] = []
  const warnings: Issue[] = []
  const err = (code: Issue['code'], message: string) =>
    errors.push({ level: 'error', code, id: movie.id, start, message })

  const raw = start === 'en' ? movie.startEn : movie.startEs
  const noSpain = spainHasNoOwnTitle(movie)

  // Step 2: a Spain option that shouldn't exist is a data mistake (RC-06).
  if (noSpain && raw.spain !== null) {
    err('RC-06', `spain option "${raw.spain}" set but Spain kept or shares the title`)
  }

  // Steps 1 and 3: collect non-empty options and merge normalized duplicates.
  const byKey = new Map<string, ChoiceOption>()
  for (const type of SOURCE_TYPES) {
    const text = raw[type]
    if (text === null || text.trim() === '') continue
    if (type === 'spain' && noSpain) continue
    const key = normalize(text)
    const existing = byKey.get(key)
    if (existing) {
      if (!existing.types.includes(type)) existing.types.push(type)
    } else {
      byKey.set(key, { text, types: [type] })
    }
  }

  // A choice matching Spain's real title also gets the Spain type (English start only:
  // Spanish-start Spain choices are translations back into English).
  if (start === 'en' && !noSpain && movie.titles.spain !== null) {
    const spainOpt = byKey.get(normalize(movie.titles.spain))
    if (spainOpt && !spainOpt.types.includes('spain')) spainOpt.types.push('spain')
  }

  // Step 4: wrong choices must never be a valid title (RC-04, RC-05).
  const correctKey = normalize(correctTitle(movie, start))
  const alsoValid = new Set(movie.alsoValid[choiceLanguage(start)].map(normalize))
  for (const [key, opt] of [...byKey]) {
    if (key === correctKey) {
      err('RC-04', `wrong choice "${opt.text}" equals the correct answer`)
      byKey.delete(key)
    } else if (alsoValid.has(key)) {
      err('RC-05', `wrong choice "${opt.text}" matches alsoValid`)
      byKey.delete(key)
    }
  }

  const options = [...byKey.values()]
  const needed = config.choices.perQuestion - 1

  // Step 5: enough wrong choices (RC-07).
  if (options.length < needed) {
    err('RC-07', `only ${options.length} wrong choices after merging; need ${needed}`)
  }

  // Pinned types must exist (RC-08).
  for (const type of movie.pinned) {
    if (!options.some((o) => o.types.includes(type))) {
      err('RC-08', `pinned type "${type}" has no option`)
    }
  }

  // Step 8: length warning (RC-11).
  if (options.length > 0) {
    const avg = options.reduce((sum, o) => sum + o.text.length, 0) / options.length
    const ratio = correctTitle(movie, start).length / avg
    if (ratio < config.lengthWarning.min || ratio > config.lengthWarning.max) {
      warnings.push({
        level: 'warning',
        code: 'RC-11',
        id: movie.id,
        start,
        message: `correct answer ${ratio.toFixed(1)}× avg length`,
      })
    }
  }

  return { options, errors, warnings }
}

function wrongLang(start: StartLanguage, types: SourceType[]): LangTag {
  if (start === 'es') return 'en-US'
  return types.includes('spain') ? 'es-ES' : 'es-MX'
}

/** Steps 6–7: pinned first, the rest at random, then shuffle with the correct answer. */
export function pickChoices(
  movie: PlayableMovie,
  start: StartLanguage,
  options: ChoiceOption[],
  config: Pick<GameConfig, 'choices'>,
  rng: Rng,
): Choice[] {
  const needed = config.choices.perQuestion - 1
  const pinned = options.filter((o) => o.types.some((t) => movie.pinned.includes(t)))
  const rest = options.filter((o) => !pinned.includes(o))
  const chosen = [...pinned.slice(0, needed), ...pick(rest, needed - Math.min(pinned.length, needed), rng)]

  const wrong: Choice[] = chosen.map((o) => ({
    text: o.text,
    lang: wrongLang(start, o.types),
    correct: false,
    types: [...o.types],
  }))
  const correct: Choice = {
    text: correctTitle(movie, start),
    lang: start === 'en' ? 'es-MX' : 'en-US',
    correct: true,
    types: [],
  }
  return shuffle([correct, ...wrong], rng)
}
