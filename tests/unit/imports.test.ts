// Browser code never imports the catalog or server code (contracts/api.md "No-leak rule").
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const root = new URL('../../', import.meta.url).pathname
const browserDirs = ['src/ui', 'src/api', 'src/storage']

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? files(p) : [p]
  })
}

test('no browser file imports generated/catalog.json or server/', () => {
  const all = [...browserDirs.flatMap((d) => files(join(root, d))), join(root, 'src/main.tsx')]
  const offenders = all.filter((f) => {
    const text = readFileSync(f, 'utf8')
    return /from\s+['"][^'"]*(generated\/catalog\.json|\/server\/)/.test(text) || /import\(['"][^'"]*catalog\.json/.test(text)
  })
  expect(offenders.map((f) => f.slice(root.length))).toEqual([])
})
