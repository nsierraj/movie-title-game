// Bindings visible to the Worker tests (wrangler.jsonc plus vitest.config.ts test bindings).
declare namespace Cloudflare {
  interface Env {
    DB: D1Database
    TEST_SEED_ENABLED?: string
    TEST_MIGRATIONS: import('cloudflare:test').D1Migration[]
  }
}
