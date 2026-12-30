# Implementation Plan: Catalog Review Tool

**Branch**: `009-review-tool` | **Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

## Summary

`npm run review` starts a small server on this Mac and opens a page. The page shows the movies, runs the release check
as fields change, and sends one movie at a time to be saved. The server checks it again and rewrites only that movie in
`catalog/movies.yaml`.

## Decisions

- **Vite serves the page**, because the project already has it. The page is in `review/`, outside `src/`, so no build of
  the game can include it.
- **The page imports the release check and the question builder themselves** (`src/catalog/release-check.ts`,
  `src/game/deal.ts`). Nothing is copied, so a new rule reaches the tool on its own.
- **One movie is checked as if it were approved**: the release check runs on it alone, and problems about the whole
  catalog are left out. The catalog's own state comes from a run on everything.
- **Only the movie's own text is replaced in the file.** The rest is copied as it was, byte for byte.
- **A save names the version of the file it saw.** If the file changed since, it's refused.
- **The file is written beside the old one, then swapped in**, so an interrupted save leaves the old file.
- **Private to this Mac**: it listens on 127.0.0.1, and refuses requests with another host name or from another page.
- **"Since the last release"** compares with `origin/main` in git, because merging is what releases.

## Constitution Check

| Principle | How this plan meets it | |
|---|---|---|
| I. Title accuracy | Only the owner approves, one movie at a time, and never without two sources | ✅ |
| II. Fair questions | The same rules as the release, before saving | ✅ |
| III. Bilingual parity | No player-facing text. The tool is for the owner, in English | ✅ |
| IV. Server holds the answers | Nothing is added to the page or the API | ✅ |
| V. Tunable | This is the review tool the principle asks for | ✅ |
| VI. Accessible, fast, free | Native controls, labels, no hosting | ✅ |
| VII. Prove before building | PRD F9, a must-have, chosen by the owner on 2026-12-30 | ✅ |

## Risks

| Risk | Response |
|---|---|
| A save damages the file | Only one movie's text is replaced, the result is parsed and compared before writing, and git has the history |
| A website open in the same browser calls the tool | Host and origin checks, with tests |
| The tool and the release disagree | They run the same code |
