# Quickstart and Validation: Progression and Survival (Build Step 2)

**Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

## 1. Prerequisites

- Node 26 and the dev clone at `~/Developer/nsierraj/movie-title-game`, then run `npm ci`.
  - wrangler, `@cloudflare/vitest-plugin` and `@cloudflare/workers-types` are dev dependencies, so
    there is no global install.
- **For deploying only** (owner, once):
  1. Create a free Cloudflare account. No card is needed.
  2. Run `npx wrangler login`.
  3. Run `npx wrangler d1 create ntwic`, then copy the database ID into `wrangler.jsonc`.
  4. Create an API token with *Workers Scripts: Edit* and *D1: Edit*.
  5. Add GitHub repo secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
  6. Add GitHub repo variables `API_ENABLED=true` and `API_URL=https://<worker>.workers.dev`.

## 2. Run locally

```sh
npm run dev:api     # fixture catalog → wrangler dev on :8787 with local D1 (migrations applied, --var TEST_SEED_ENABLED:1)
npm run dev         # Vite on :5173 with VITE_API_URL=http://localhost:8787
```

Open `http://localhost:5173/movie-title-game/`, then:
1. Play a Classic round in English.
2. Reload mid-question. It should resume on the same question.
3. Finish the round, then play a Survival run in Spanish.

## 3. Automated checks (all run in CI)

| Command | Proves |
|---|---|
| `npm test` | Unit tests: scoring (2,825 and 950 from config), levels, every badge's earn and just-miss pair, day boundaries across daylight saving, config rules, release check with RC-02 per difficulty, i18n parity including level and badge names |
| `npm run test:worker` | API against local D1: exact pre-lock key sets (no-leak gate), idempotent answers and next, resume, abandon, one active round, Survival sequence and no repeats, Survival `completed`, limits, report dedupe, owner SQL (confirm awards `film-critic`; delete removes every table's rows) |
| `npm run catalog` | Real catalog passes the release check: `✔ 40 approved (12 easy, 14 medium, 14 hard)` or more, 0 errors |
| `npm run build && npm run size` | Browser JS within 50 KB gzipped; no catalog title, `ZodError` or `YAMLParseError` in `dist/` |
| `npm run test:e2e` | Keyboard Classic and Survival rounds; resume after reload; offline banner and retry with Playwright offline mode (answer counts once); results, level-up and badge announcement; progress screen; report button; axe on every screen; `lang` on every title; no catalog title in any response before the lock |

## 4. Manual checks (owner)

| # | Check | Pass when |
|---|---|---|
| 1 | Approve level names, badge names and new interface text | Every [Proposed] value in contracts/locale-keys.md and contracts/config-schema.md is approved or edited |
| 2 | Review the 20 new movies, timed | 40 or more approved, 12/14/14 at least; time recorded (SC-009) |
| 3 | First question speed (SC-004) | A fresh browser profile (no stored device) with 4G throttling on the live site: open the link, tap Play, and the first question is visible in under 3 s. The network panel shows two API requests and no OPTIONS preflight |
| 4 | Install on Android and iPhone (US5) | Icon reads "Not Its Name" and opens full screen in portrait. On Android, progress matches the browser; on iPhone, starting as a new device is accepted |
| 5 | Persistence (SC-006) | Close and reopen 10 times: level, XP, bests and badges unchanged |
| 6 | Connection (SC-005) | Airplane mode mid-question 10 times: banner shows, the question stays, the answer counts once |
| 7 | Report flow | Report from the reveal card; `npm run owner -- reports` lists it; `confirm` awards *Crítico de cine*, shown at the next visit |
| 8 | Export and delete | `npm run owner -- export` writes a dump; `delete-device` on a test device removes it |
| 9 | Cost (SC-007) | Cloudflare dashboard shows the Free plan and no charges after 2 weeks |

## 5. Exit test (SC-001)

1. Send the link to the same 5 family members. Don't send reminders or prompts.
2. After 14 days, run `npm run owner -- exit-test --since <date sent> --exclude <your device prefixes>`.
   Match devices to people using the first-seen dates; one person may have two devices.
3. Record the result in `specs/002-progression-survival/playtest-results.md`, using P1 to P5.
4. Step 3 starts only if at least 3 of the 5 finished a round on 2 or more different days.
