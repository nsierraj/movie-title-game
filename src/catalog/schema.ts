// Build-time only: never import from src/ui, src/game, src/storage or src/main.tsx.
// Formats: contracts/catalog-schema.md and contracts/config-schema.md.
import { z } from 'zod'
import { normalize } from '../game/normalize.ts'
import type { GameConfig, MovieRecord } from '../game/types.ts'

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

export const GameConfigSchema = z
  .strictObject({
    version: z.number().int().positive(),
    classic: z.strictObject({
      questionsPerRound: z.number().int().positive(),
      mix: z.strictObject({
        easy: z.number().int().min(0),
        medium: z.number().int().min(0),
        hard: z.number().int().min(0),
      }),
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
    release: z.strictObject({ minApproved: z.number().int().positive() }),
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
