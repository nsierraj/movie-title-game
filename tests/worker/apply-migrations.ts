// Setup files run outside per-file storage isolation and may run more than once;
// applyD1Migrations only applies migrations that haven't run yet.
import { applyD1Migrations } from 'cloudflare:test'
import { env } from 'cloudflare:workers'

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS)
