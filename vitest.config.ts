// Two Vitest projects (research R15): `unit` runs in Node; `worker` runs the Cloudflare Worker
// with a local D1 database and the migrations applied.
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

const migrations = await readD1Migrations(new URL('./migrations', import.meta.url).pathname)

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        plugins: [
          cloudflareTest({
            wrangler: { configPath: './wrangler.jsonc' },
            // Test-only bindings. TEST_SEED_ENABLED never appears in wrangler.jsonc.
            miniflare: { bindings: { TEST_MIGRATIONS: migrations, TEST_SEED_ENABLED: '1' } },
          }),
        ],
        test: {
          name: 'worker',
          include: ['tests/worker/**/*.test.ts'],
          setupFiles: ['./tests/worker/apply-migrations.ts'],
        },
      },
    ],
  },
})
