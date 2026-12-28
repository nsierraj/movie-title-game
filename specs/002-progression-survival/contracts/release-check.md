# Contract: Release check, step 2 changes

Extends [../../001-classic-mode-prototype/contracts/release-check.md](../../001-classic-mode-prototype/contracts/release-check.md).
RC-01 and RC-03 to RC-09 and RC-11 are unchanged.

| Code | Level | Step 2 rule |
|---|---|---|
| RC-02 | error | Each difficulty has at least `release.minPerDifficulty` approved records (12 easy, 14 medium, 14 hard). The message names the difficulty and the shortfall, for example `ERROR RC-02 hard: 9 approved, 14 required (short 5)` |
| RC-10 | warning | Removed. RC-02 now covers what it warned about |
| RC-12 | error | The config passes the step 2 rules in [config-schema.md](./config-schema.md): the 2,825 and 950 totals, combo order, survival sequence, and badge IDs matched by locale keys |

## Fixture builds

- `npm run catalog:fixture` passes `--fixture`. That downgrades **only** RC-02 to a warning and
  prints `WARN  RC-02 (fixture only) …`.
- `npm run catalog` and CI's release step never pass `--fixture`. A unit test checks that
  `--fixture` changes nothing else.

## Output

- `src/generated/catalog.json` (approved records, without sources or notes) and
  `src/generated/config.json`.
- The Worker imports both. The browser imports only `config.json`, which holds no answers.
- The leak test checks that `dist/` contains no title from `catalog.json`.
