// The catalog review tool (specs/009-review-tool): `npm run review`. Runs on this computer only.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import preact from '@preact/preset-vite'
import { createServer } from 'vite'
import { parse } from 'yaml'
import { movieIssues, replaceMovie } from '../src/catalog/review.ts'
import { CatalogSchema, GameConfigSchema, MovieRecordSchema } from '../src/catalog/schema.ts'
import type { GameConfig, MovieRecord } from '../src/game/types.ts'
import { en } from '../src/i18n/en.ts'
import { es } from '../src/i18n/es.ts'

const root = resolve(import.meta.dirname, '..')
const { values: opts } = parseArgs({
  options: {
    catalog: { type: 'string', default: 'catalog/movies.yaml' },
    config: { type: 'string', default: 'config/game.yaml' },
    base: { type: 'string' },
    port: { type: 'string', default: '4180' },
    'no-open': { type: 'boolean', default: false },
  },
})
const catalogPath = resolve(root, opts.catalog)
const keys = { en: Object.keys(en), es: Object.keys(es) }

const versionOf = (text: string) => createHash('sha256').update(text).digest('hex')

/** Zod's list as one line, naming the movie rather than its position. */
function readCatalog(text: string): MovieRecord[] {
  const raw = parse(text) as { id?: string }[]
  const result = CatalogSchema.safeParse(raw)
  if (result.success) return result.data
  const [first] = result.error.issues
  const [index, ...field] = first.path
  throw new Error(`${raw?.[index as number]?.id ?? 'The file'}: ${field.join('.')} ${first.message}`)
}

const readConfig = (): GameConfig => GameConfigSchema.parse(parse(readFileSync(resolve(root, opts.config), 'utf8')))

/** The movies as last released: merging to main releases them. */
function readBase(): MovieRecord[] | null {
  try {
    const text = opts.base
      ? readFileSync(resolve(root, opts.base), 'utf8')
      : execFileSync('git', ['show', 'origin/main:catalog/movies.yaml'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })
    return readCatalog(text)
  } catch {
    return null
  }
}

function state() {
  try {
    const text = readFileSync(catalogPath, 'utf8')
    return { version: versionOf(text), records: readCatalog(text), config: readConfig(), base: readBase() }
  } catch (err) {
    return { problem: (err as Error).message }
  }
}

function save(body: { version?: unknown; record?: unknown }): [status: number, reply: unknown] {
  const text = readFileSync(catalogPath, 'utf8')
  if (body.version !== versionOf(text)) return [409, { error: 'stale' }]
  const parsed = MovieRecordSchema.safeParse(body.record)
  if (!parsed.success) return [400, { error: 'invalid', issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }]
  const record = parsed.data
  const known = readCatalog(text)
  if (!known.some((r) => r.id === record.id)) return [400, { error: 'invalid', issues: [`No movie ${record.id}`] }]
  if (record.status === 'approved') {
    const errors = movieIssues(record, readConfig(), keys).filter((i) => i.level === 'error')
    if (errors.length > 0) return [400, { error: 'invalid', issues: errors.map((i) => i.message) }]
  }
  const next = replaceMovie(text, record)
  readCatalog(next)
  const beside = `${catalogPath}.saving`
  writeFileSync(beside, next)
  renameSync(beside, catalogPath)
  return [200, state()]
}

async function readBody(req: IncomingMessage): Promise<string> {
  const parts: Buffer[] = []
  for await (const part of req) parts.push(part as Buffer)
  return Buffer.concat(parts).toString('utf8')
}

function reply(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

if (!existsSync(catalogPath)) {
  console.error(`No catalog at ${catalogPath}`)
  process.exit(1)
}

const server = await createServer({
  configFile: false,
  root: resolve(root, 'review'),
  cacheDir: resolve(root, 'node_modules/.vite-review'),
  logLevel: 'error',
  // Found ahead of time, or the first visit would reload the page halfway.
  optimizeDeps: { include: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'preact/jsx-dev-runtime', 'yaml', 'zod'] },
  server: { host: '127.0.0.1', port: Number(opts.port), cors: false, fs: { allow: [root] }, watch: { ignored: ['**/catalog/**'] } },
  plugins: [
    preact(),
    {
      name: 'review-api',
      configureServer({ middlewares }) {
        middlewares.use((req, res, next) => {
          // Another website could point its own name here, or post to this address.
          const { host, origin } = req.headers
          const port = req.socket.localPort
          if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return reply(res, 403, { error: 'host' })
          if (req.method === 'GET' && req.url === '/api/catalog') return reply(res, 200, state())
          if (req.method === 'POST' && req.url === '/api/save') {
            if (origin !== `http://${host}` || req.headers['content-type'] !== 'application/json') return reply(res, 403, { error: 'origin' })
            return void readBody(req)
              .then((body) => reply(res, ...save(JSON.parse(body))))
              .catch((err: Error) => reply(res, 500, { error: err.message }))
          }
          if (req.url?.startsWith('/api/')) return reply(res, 404, { error: 'not-found' })
          next()
        })
      },
    },
  ],
})
await server.listen()
const address = server.httpServer!.address() as { port: number }
const url = `http://127.0.0.1:${address.port}/`
console.log(`Catalog review: ${url}\nPress Control+C to stop.`)
if (!opts['no-open'] && process.platform === 'darwin') execFileSync('open', [url])
