# Validation: 001 Classic mode prototype

Run of [quickstart.md](./quickstart.md) §2 and §3 (T054), 2026-12-27, on the dev clone
(macOS, Node 26, Playwright 1.66 with Chromium and WebKit). Browser tests run on the fixture
catalog (`tests/fixtures/catalog.yaml`, 15 approved, 6 easy / 5 medium / 4 hard). The rows marked
"after T040" were rerun on the real catalog once the owner's review was done the same day.

## T040 review (SC-007)

- Guided review of the 19 open movies, one at a time, with every title, choice and source shown:
  **3 min 26 s** (21:32:23 to 21:35:49 UTC). All 19 approved as written. Some Like It Hot was
  dropped beforehand (RC-05 conflict); Brokeback Mountain got two more Mexico sources
  (SensaCine México, FilmAffinity México) and keeps Spain as the original title.
- Caveat for the 150-movie estimate: sources and wording were already gathered and laid out, so
  this time measures the owner's decision pass, not research. Budget research time separately.
- Draft Spanish strings confirmed: `genre.crime` changed to Crimen; Suspenso and Del oeste kept;
  the Spanish `question.prompt` changed to "¿Cómo se llama en inglés?".

## §2 Automated checks

| Command | Result | Notes |
|---|---|---|
| `npm run catalog` | Pass (after T040) | `✔ 19 approved (8 easy, 7 medium, 4 hard) · 0 errors · 7 warnings`, all RC-11 length warnings |
| `npm test` | Pass | 10 files, 116 tests |
| `npm run build` | Pass (after T040) | Real catalog; `tsc` clean, `dist/` created |
| `npm run test:e2e` | Pass | 56 passed, 4 skipped on purpose (keyboard round and leak scan run on desktop Chromium only; clipboard fallback is Chromium-only in Playwright) |
| `npm run size` | Pass | 13.66 KB of 50 KB gzipped JS on the real build; no `ZodError` or `YAMLParseError` in `dist/` |

Negative check (run before T040, on a copy of the fixture): setting
`die-hard-1988` `startEs.literal` to `Die Hard` gives
`ERROR RC-04 die-hard-1988 [start=es] wrong choice "Die Hard" equals the correct answer` and
exit 1, and no output is written.

Dry run of the import on the real starter markdown (written to a scratch folder, not
`catalog/`): 20 records, all `draft`. Its fields match the hand-built fixture exactly for the 18
shared movies. With every movie approved, the release check reports exactly two errors, both on
the starter's "check these first" list:

- `RC-05 some-like-it-hot-1959 [start=en] wrong choice "Con faldas y a lo loco" matches alsoValid`
- `RC-03 brokeback-mountain-2005 1 source(s); approved records need 2`

Secret scan: `gitleaks git --redact` through `.githooks/pre-push`, no leaks.

## §3 Manual checks

| # | Check | Status | Evidence |
|---|---|---|---|
| 1 | Round in English | Pass (automated) | `round.spec.ts` "Classic round starting in en", every scenario; screenshots reviewed at iPhone 13 size |
| 2 | Round in Spanish | Pass (automated) | `round.spec.ts` "starting in es"; `language-memory.spec.ts` checks no leftover English interface text after switching |
| 3 | Language memory | Pass (automated) | `language-memory.spec.ts` scenarios 1 to 3 |
| 4 | Fresh movies | Partly (automated) | The fixture can't fill two rounds without repeats (6 easy for 8 slots). `fresh-movies.spec.ts` proves round 2 deals every unseen movie and repeats only the rest. The real catalog has 8 easy, 7 medium and 4 hard, so a full no-repeat second round still falls one medium movie short. |
| 5 | Screen reader (VoiceOver) | **Owner** | `lang` attributes on every title are tested (`accessibility.spec.ts`); spoken pronunciation needs a person |
| 6 | Load time (Lighthouse, live URL) | Pass | T056, below |
| 7 | Phone portrait | Partly (automated) | 360×640 emulation passes (four choices visible, Eternal Sunshine wraps); a real phone check is still to do |

## T056 Lighthouse (SC-003)

Lighthouse 13.9.1, mobile profile (simulated slow 4G, mid-range phone), headless Chromium,
against https://nsierraj.github.io/movie-title-game/ on 2026-12-27:

| Metric | Result |
|---|---|
| Performance / Accessibility / Best practices | 100 / 100 / 96 |
| First Contentful Paint | 1.0 s |
| Largest Contentful Paint | 1.0 s |
| Time to Interactive | 1.0 s |
| Total Blocking Time | 0 ms |
| Cumulative Layout Shift | 0 |

SC-003 (first question under 3 s): the Start screen is interactive at 1.0 s, and dealing the
first question is local work after one tap, with no network request. Pass. The 96 came from a
404 on `/favicon.ico`; an inline icon in `index.html` fixes it from the next deploy.

## Open items

- §3 checks 5 and 7 (VoiceOver, real phone).
- Check 4 needs one more approved medium movie for a fully fresh second round.
