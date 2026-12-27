import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import type { GameConfig, MovieRecord } from '../../src/game/types.ts'

const root = new URL('../../', import.meta.url)

export function readRepoFile(path: string): string {
  return readFileSync(new URL(path, root), 'utf8')
}

export function loadFixtureCatalog(): MovieRecord[] {
  return parse(readRepoFile('tests/fixtures/catalog.yaml')) as MovieRecord[]
}

export function loadConfig(): GameConfig {
  return parse(readRepoFile('config/game.yaml')) as GameConfig
}

export function fixtureMovie(id: string): MovieRecord {
  const movie = loadFixtureCatalog().find((m) => m.id === id)
  if (!movie) throw new Error(`fixture movie not found: ${id}`)
  return structuredClone(movie)
}
