# Contract: Release check (`npm run catalog`)

The release check runs as part of `npm run build` and in CI before deploy. It covers PRD F3,
spec FR-014 and constitution Principles I and II.

## Inputs and outputs

- **Reads**: `catalog/movies.yaml`, `config/game.yaml`.
- **Writes, on success**: `src/generated/catalog.json` (approved records only, see
  [data-model.md](../data-model.md#playablemovie-generated-srcgeneratedcatalogjson)) and
  `src/generated/config.json`.
- **Exit code**: `0` on success, even with warnings; `1` on any error. On error it writes no
  output files.

## Checks

Titles are compared after normalization: lowercase, accents removed, `¿?¡!` and other punctuation
removed, whitespace collapsed.

Each approved record is checked in both starting languages.

| ID | Level | Rule |
|---|---|---|
| RC-01 | error | The file and config match their schemas ([catalog-schema.md](./catalog-schema.md), [config-schema.md](./config-schema.md)) |
| RC-02 | error | At least `release.minApproved` (10) records are approved |
| RC-03 | error | Each approved record has 2 or more sources |
| RC-04 | error | No wrong choice equals the correct answer for that starting language |
| RC-05 | error | No wrong choice equals a title in that language's `alsoValid` list |
| RC-06 | error | The Spain option is `null` when `titles.spain` is `null` or equals `titles.mexico` |
| RC-07 | error | At least 3 wrong choices remain after duplicates are merged |
| RC-08 | error | Every pinned type has a non-null option, after merging, in both languages |
| RC-09 | error | Genre key exists in both locale files |
| RC-10 | warning | The approved set cannot fill the difficulty mix (for example fewer than 4 hard) |
| RC-11 | warning | The correct answer's length is outside 0.6× to 1.6× the average wrong-choice length |
| RC-13 | error | A movie is in no decade filter or in two, or a decade has too few movies (added by `specs/005-filters`; the minimum is a warning in fixture builds) |

## Message format

```text
ERROR RC-05 home-alone-1990 [start=es] wrong choice "Alone at Home" matches alsoValid
WARN  RC-11 eternal-sunshine-of-the-spotless-mind-2004 [start=en] correct answer 2.1× avg length
✔ 18 approved (8 easy, 7 medium, 3 hard) · 0 errors · 2 warnings
```

## Leak test (FR-013)

An end-to-end test scans the built `dist/` files after decoding any `\uXXXX` escapes. A
non-approved record's original and Mexican titles must not appear there, unless the same text is
also used by an approved record. A unit test also checks that every `id` in
`src/generated/catalog.json` belongs to an approved record. A test build on 2026-12-27 confirmed
that Vite keeps accented text unescaped, but the decode step guards against a future change.
