# Quickstart: Validate the Classic Mode Prototype

**Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

This guide checks that step 1 works from start to finish. The automated checks come first, then
the manual checks that need a person, then the playtest.

## Prerequisites

- Node 26 or later, and npm.
- gitleaks (`brew install gitleaks`) for the local pre-push secret scan.
- Playwright browsers: `npx playwright install chromium webkit`.
- **Working folder:** the repository currently sits in a Google Drive synced folder, so
  `node_modules/` would sync tens of thousands of files. It's better to develop from a clone
  outside Drive (for example `git clone https://github.com/nsierraj/movie-title-game
  ~/code/movie-title-game`). Either way, both `node_modules/` and `dist/` are git-ignored.

## 1. Catalog import (one time)

1. Finish and time the review in `starter-catalog-20-movies.md`. Mark `[x]` to approve, or write
   "drop". Record the time taken (SC-007).
2. Run `npm run catalog:import`. Expected: `catalog/movies.yaml` is created with 20 records,
   each with status `approved`, `draft` or `dropped` to match your marks. The command refuses to
   run again if the file already exists.
3. Check the `alsoValid`, `pinned` and `rating` fields the import filled in (see
   [catalog-schema.md](./contracts/catalog-schema.md#import-from-the-starter-markdown-one-time)).
   - **Some Like It Hot:** settle the dispute before approving. If *Con faldas y a lo loco* was
     also used in Mexico, drop the movie (Principle I). If your sources show it wasn't, remove
     it from `alsoValid`, and the Spain choice stays as a fair wrong answer. Approving it with
     both in place fails the release check (RC-05).
   - **Brokeback Mountain:** it has only one source, so approving it fails RC-03 until you add a
     second.

## 2. Automated checks

| Command | Proves | Expected |
|---|---|---|
| `npm run catalog` | Release check, FR-013 and FR-014 ([release-check.md](./contracts/release-check.md)) | `✔ N approved … 0 errors`, exit 0 |
| `npm test` | Normalization, choice rules, dealing, storage and locale completeness | all pass |
| `npm run build` | Types, locale key parity, production bundle | `dist/` created |
| `npm run test:e2e` | Keyboard round, language memory, double tap, `lang` attributes, axe scan, leak test | all pass on desktop Chromium and mobile WebKit |
| `npm run size` | Bundle budget, 50 KB gzip or less (SC-003 proxy) | pass |

Negative check: in a copy of `catalog/movies.yaml`, set one approved record's `startEs.literal` to
its own original title, then run `npm run catalog`. Expected: `ERROR RC-04 …` and exit 1. Revert
the change.

## 3. Manual checks

Run `npm run preview` and open the printed URL.

1. **Round in English (US1).** Pick English, then play 10 questions. Each prompt shows an English
   title, year and genre, with four Spanish choices. A tap locks the answer. The reveal card shows
   the original, Mexican and Spain titles, plus a label on every wrong choice. The results screen
   shows "N of 10 right".
2. **Round in Spanish (US1).** As above, with the prompt in Spanish and English choices, and no
   English text in the interface.
3. **Language memory (US2).** Close the tab and reopen it. The interface and the preselected
   language match the last choice.
4. **Fresh movies (US4).** Play two rounds in a row. With 10 or more approved movies at the
   right mix, round 2 has no movie from round 1.
5. **Screen reader (FR-018).** With VoiceOver on, play one question in each language. The titles
   are spoken with English or Spanish pronunciation to match the title.
6. **Load time (SC-003).** Run Chrome DevTools → Lighthouse → Mobile against the deployed URL.
   The first question appears in under 3 s.
7. **Phone portrait (FR-016).** On a real phone, all four choices fit on screen, and long titles
   (Eternal Sunshine) wrap and are never cut off.

## 4. Deploy

Before the first deploy, the owner turns on GitHub Pages (Settings → Pages → Source: GitHub
Actions). After that, every push to `main` that passes CI publishes to
`https://nsierraj.github.io/movie-title-game/`.

## 5. Playtest (exit test)

Send the link to 5 family members, with no instructions. For each person, record:

- seconds from opening the link to the first question (SC-002);
- their score;
- whether they asked for another round without being prompted;
- any title they believe is wrong.

**Pass:** 3 or more of the 5 ask for another round (SC-001), and no reported title is confirmed
wrong (SC-005). Compare the average score to the 6-to-7 target (SC-008, informational only).
