# Contract: Owner tools (`npm run owner -- <command>`)

`scripts/owner.ts` runs on the owner's computer with the owner's own `npx wrangler login`. It calls
`wrangler d1 execute <db> --remote --json` and `wrangler d1 export <db> --remote`. The Worker has no
admin route and no admin secret (research R11). Every command that writes asks for confirmation
first unless `--yes` is passed. Every command has a local twin, using `--local`, that the Worker
tests and the end-to-end setup use.

| Command | What it does | Spec |
|---|---|---|
| `reports` | Lists open reports: ID, movie ID, Mexican and original title (looked up in `catalog/movies.yaml`), starting language, date, and how many devices reported the same movie | FR-024 |
| `confirm <reportId>` | Sets the report to `confirmed` and awards `film-critic` to its device, in one batch | FR-024, FR-014 |
| `dismiss <reportId>` | Sets the report to `dismissed` | FR-024 |
| `delete-device <deviceId>` | Deletes the device's rounds, questions, answers, progress, badges, play days and reports | FR-028 |
| `export [--out file]` | Full SQL dump; defaults to `exports/ntwic-YYYY-MM-DD.sql` (git-ignored). Warns that the database is unavailable while it runs | FR-028 |
| `exit-test --since YYYY-MM-DD [--exclude <id-prefix>…]` | For each device with a finished round in the 14 days starting on the `--since` date (the day the link was sent), the number of distinct US Eastern days with a finished round in that window; prints how many devices reached 2 or more. `--exclude` leaves out the owner's own devices | SC-001 |

## Rules

- **Inputs**: report and device IDs are checked against `^[A-Za-z0-9-]{6,40}$`, and `--since` must
  be a real `YYYY-MM-DD` date, before any SQL is built. `wrangler d1 execute` has no bound
  parameters, so checked values go into the SQL text; neither pattern allows a quote, a space or a
  semicolon.
- **Only open reports change**: `confirm` and `dismiss` refuse a report that is already resolved.
- **Output**: lists real titles from the catalog but never prints a device ID in full. Device IDs
  show as the first 8 characters, except in `delete-device`, which takes the full ID.
- **Fixing a confirmed report**: editing `catalog/movies.yaml` stays a manual step, as in step 1.
  The script reminds the owner after `confirm`.
- **A device is not a person.** One player can have several devices, for example Safari and an
  iPhone home-screen install, which may keep separate storage. The owner's own test devices also
  appear. The script prints each device's first-seen date and day count, so the owner can match
  devices to the 5 family members before recording the result.
- **Exit test**: the result goes into `specs/002-progression-survival/playtest-results.md` by hand,
  using P1 to P5, never device IDs or names.
