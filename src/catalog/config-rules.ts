// Build-time only. Step 2 config rules (specs/002-progression-survival/contracts/config-schema.md
// "Rules"), run by the release check as RC-12. Input has already passed GameConfigSchema.
import { DAILY_QUESTIONS, dailyTotal } from '../game/daily.ts'
import { perfectScore } from '../game/scoring.ts'
import { BADGE_RULES_WITH_N, DIFFICULTIES, type GameConfig } from '../game/types.ts'

/** Published maximums (PRD section 5). Fixed regression numbers, not derived from config. */
export const PUBLISHED_MAX = { classic: 2825, daily: 950 } as const

const takesN = new Set<string>(BADGE_RULES_WITH_N)

/** One message per broken rule; empty when the config is good. */
export function checkConfigRules(c: GameConfig, localeKeys?: { en: readonly string[]; es: readonly string[] }): string[] {
  const out: string[] = []

  for (const d of DIFFICULTIES) {
    const p = c.scoring.points[d]
    if (!(Number.isInteger(p) && p > 0)) out.push(`scoring.points.${d} must be a positive whole number`)
  }

  if (c.combo[0]?.from !== 1) out.push('combo must start at from: 1')
  for (let i = 1; i < c.combo.length; i++) {
    if (c.combo[i].from <= c.combo[i - 1].from) out.push('combo must be sorted by from, with no repeats')
    if (c.combo[i].x < c.combo[i - 1].x) out.push(`combo row ${i} lowers the multiplier`)
  }

  const classic = perfectScore(c.classic.mix, c)
  if (classic !== PUBLISHED_MAX.classic) {
    out.push(`a perfect Classic round scores ${classic}, not ${PUBLISHED_MAX.classic} (update the PRD with it)`)
  }
  const daily = perfectScore(c.daily.mix, c)
  if (daily !== PUBLISHED_MAX.daily) {
    out.push(`a perfect daily round scores ${daily}, not ${PUBLISHED_MAX.daily} (update the PRD with it)`)
  }

  if (dailyTotal(c) !== DAILY_QUESTIONS) out.push(`daily.mix totals ${dailyTotal(c)}, not ${DAILY_QUESTIONS}`)

  c.levels.names.forEach((name, i) => {
    if (!name.en.trim() || !name.es.trim()) out.push(`levels.names[${i}] needs both en and es`)
  })

  const seq = c.survival.sequence
  seq.forEach((step, i) => {
    const last = i === seq.length - 1
    if (last && step.count !== null) out.push('the last survival.sequence entry must have count: null')
    if (!last && !(step.count !== null && step.count > 0)) out.push(`survival.sequence[${i}].count must be positive`)
  })
  if (c.survival.lives < 1) out.push('survival.lives must be at least 1')

  if (c.nickname.minLength > c.nickname.maxLength) out.push('nickname.minLength is above nickname.maxLength')
  if (c.hints.remove > c.choices.perQuestion - 2) out.push('hints.remove leaves no wrong title')
  if (c.groups.minLength > c.groups.maxLength) out.push('groups.minLength is above groups.maxLength')

  if (c.filters.minMovies < c.classic.questionsPerRound) out.push('filters.minMovies is below classic.questionsPerRound')
  const decades = c.filters.decades.map((d) => d.id)
  if (new Set(decades).size < decades.length) out.push('a filters.decades id repeats')
  for (const lang of ['en', 'es'] as const) {
    for (const id of decades) {
      const key = `filter.decade.${id}`
      if (localeKeys && !localeKeys[lang].includes(key)) out.push(`"${key}" missing from ${lang} locale`)
    }
  }

  const ids = new Set<string>()
  for (const b of c.badges) {
    if (ids.has(b.id)) out.push(`badge id ${b.id} repeats`)
    ids.add(b.id)
    if (takesN.has(b.rule) && b.n === undefined) out.push(`badge ${b.id}: rule ${b.rule} needs n`)
    if (!takesN.has(b.rule) && b.n !== undefined) out.push(`badge ${b.id}: rule ${b.rule} takes no n`)
    if (localeKeys) {
      for (const lang of ['en', 'es'] as const) {
        for (const part of ['name', 'condition']) {
          const key = `badge.${b.id}.${part}`
          if (!localeKeys[lang].includes(key)) out.push(`badge ${b.id}: "${key}" missing from ${lang} locale`)
        }
      }
    }
  }

  for (const d of DIFFICULTIES) {
    if (c.release.minPerDifficulty[d] < c.classic.mix[d]) {
      out.push(`release.minPerDifficulty.${d} is below classic.mix.${d}`)
    }
    if (c.release.minPerDifficulty[d] < c.daily.mix[d]) {
      out.push(`release.minPerDifficulty.${d} is below daily.mix.${d}`)
    }
  }
  return out
}
