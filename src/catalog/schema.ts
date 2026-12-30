// Build-time only: never import from src/ui, src/game, src/storage or src/main.tsx.
// Formats: contracts/catalog-schema.md and contracts/config-schema.md.
import { z } from 'zod'
import { normalize } from '../game/normalize.ts'
import { BADGE_RULES_WITH_N, BADGE_RULES_WITHOUT_N, type GameConfig, type MovieRecord } from '../game/types.ts'

const nonEmpty = z.string().trim().min(1)
const difficulty = z.enum(['easy', 'medium', 'hard'])
const sourceType = z.enum(['similar', 'literal', 'spain', 'invented'])
export const GENRE_KEYS = [
  'action',
  'comedy',
  'crime',
  'drama',
  'musical',
  'romance',
  'thriller',
  'western',
] as const

const wrongOptions = z.strictObject({
  similar: nonEmpty.nullable(),
  literal: nonEmpty.nullable(),
  spain: nonEmpty.nullable(),
  invented: nonEmpty.nullable(),
})

const source = z.strictObject({
  label: nonEmpty,
  url: z.string().regex(/^https:\/\/\S+$/, 'source url must be https'),
})

export const MovieRecordSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*-\d{4}$/, 'id must be <slug>-<year>'),
    status: z.enum(['draft', 'approved', 'dropped']),
    year: z.number().int().min(1900).max(new Date().getFullYear()),
    genre: z.enum(GENRE_KEYS),
    rating: z.enum(['G', 'PG', 'PG-13', 'R', 'NR']),
    difficulty,
    titles: z.strictObject({
      original: nonEmpty,
      mexico: nonEmpty,
      spain: nonEmpty.nullable(),
    }),
    alsoValid: z.strictObject({
      es: z.array(nonEmpty),
      en: z.array(nonEmpty),
    }),
    startEn: wrongOptions,
    startEs: wrongOptions,
    pinned: z
      .array(sourceType)
      .max(3)
      .refine((p) => new Set(p).size === p.length, 'pinned types must not repeat')
      .default([]),
    sources: z.array(source),
    notes: z.string().optional(),
    tmdbId: z.number().int().nullable().optional(),
  })
  .refine((r) => normalize(r.titles.original) !== normalize(r.titles.mexico), {
    error: 'original and mexico titles must differ',
    path: ['titles', 'mexico'],
  })

export const CatalogSchema = z.array(MovieRecordSchema).superRefine((records, ctx) => {
  const seen = new Set<string>()
  records.forEach((r, i) => {
    if (seen.has(r.id)) {
      ctx.addIssue({ code: 'custom', message: `duplicate id ${r.id}`, path: [i, 'id'], input: r.id })
    }
    seen.add(r.id)
  })
})

const DIFFS = ['easy', 'medium', 'hard'] as const
const perDifficulty = (n: z.ZodNumber) => z.strictObject({ easy: n, medium: n, hard: n })
const count = z.number().int().min(0)

export const GameConfigSchema = z
  .strictObject({
    version: z.number().int().positive(),
    classic: z.strictObject({
      questionsPerRound: z.number().int().positive(),
      mix: perDifficulty(count),
      borrowOrder: z.strictObject({
        easy: z.array(difficulty),
        medium: z.array(difficulty),
        hard: z.array(difficulty),
      }),
    }),
    choices: z.strictObject({
      perQuestion: z.number().int().refine((n): boolean => n === 4, 'perQuestion is 4 in step 1'),
    }),
    lengthWarning: z.strictObject({ min: z.number(), max: z.number() }),
    release: z.strictObject({ minPerDifficulty: perDifficulty(count) }),
    // Step 2 keys (specs/002-progression-survival/contracts/config-schema.md). Cross-field
    // rules such as the 2,825 total live in config-rules.ts and run as RC-12.
    scoring: z.strictObject({ points: perDifficulty(z.number()) }),
    combo: z.array(z.strictObject({ from: z.number().int(), x: z.number().positive() })).min(1),
    xp: z.strictObject({ scoreDivisor: z.number().int().positive(), dailyBonus: count }),
    levels: z.strictObject({
      costBase: z.number().int().positive(),
      names: z.array(z.strictObject({ en: z.string(), es: z.string() })).min(1),
    }),
    survival: z.strictObject({
      lives: z.number().int(),
      sequence: z.array(z.strictObject({ difficulty, count: z.number().int().nullable() })).min(1),
    }),
    daily: z.strictObject({ mix: perDifficulty(count) }),
    filters: z.strictObject({
      minMovies: z.number().int().positive(),
      decades: z.array(z.strictObject({ id: nonEmpty, from: z.number().int().optional(), to: z.number().int().optional() })).min(1),
    }),
    dayTimeZone: nonEmpty,
    limits: z.strictObject({ roundsPerDevicePerDay: z.number().int().positive(), codeTriesPerDay: z.number().int().positive() }),
    nickname: z.strictObject({
      minLength: z.number().int().positive(),
      maxLength: z.number().int().positive(),
      changesPerDay: count,
    }),
    hints: z.strictObject({
      perRound: z.number().int().min(0),
      remove: z.number().int().positive(),
      pointsFactor: z.number().min(0).max(1),
    }),
    groups: z.strictObject({
      minLength: z.number().int().positive(),
      maxLength: z.number().int().positive(),
      perPlayer: z.number().int().positive(),
      members: z.number().int().min(2),
      codeTriesPerDay: z.number().int().positive(),
    }),
    badges: z.array(
      z.strictObject({
        id: z.string().regex(/^[a-z]+(-[a-z]+)*$/, 'badge id must be kebab-case'),
        rule: z.enum([...BADGE_RULES_WITH_N, ...BADGE_RULES_WITHOUT_N]),
        n: z.number().int().positive().optional(),
      }),
    ),
  })
  .superRefine((c, ctx) => {
    const sum = c.classic.mix.easy + c.classic.mix.medium + c.classic.mix.hard
    if (sum !== c.classic.questionsPerRound) {
      ctx.addIssue({
        code: 'custom',
        message: `mix sums to ${sum}, not questionsPerRound (${c.classic.questionsPerRound})`,
        path: ['classic', 'mix'],
        input: c.classic.mix,
      })
    }
    for (const d of DIFFS) {
      const order = c.classic.borrowOrder[d]
      const others = DIFFS.filter((x) => x !== d)
      const ok = order.length === 2 && new Set(order).size === 2 && order.every((x) => others.includes(x))
      if (!ok) {
        ctx.addIssue({
          code: 'custom',
          message: `borrowOrder.${d} must list ${others.join(' and ')} once each`,
          path: ['classic', 'borrowOrder', d],
          input: order,
        })
      }
    }
    const { min, max } = c.lengthWarning
    if (!(min > 0 && min < 1 && 1 < max)) {
      ctx.addIssue({
        code: 'custom',
        message: 'lengthWarning needs 0 < min < 1 < max',
        path: ['lengthWarning'],
        input: c.lengthWarning,
      })
    }
  })

// Compile-time check that the schemas and src/game/types.ts stay compatible both ways.
export const _recordToType = (r: z.output<typeof MovieRecordSchema>): MovieRecord => r
export const _typeToRecord = (r: MovieRecord): z.output<typeof MovieRecordSchema> => r
export const _configToType = (c: z.output<typeof GameConfigSchema>): GameConfig => c
export const _typeToConfig = (c: GameConfig): z.output<typeof GameConfigSchema> => c
