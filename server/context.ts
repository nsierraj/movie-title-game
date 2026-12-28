// What every route gets: the database, the deployed catalog and config, and the clock.
import catalogJson from '../src/generated/catalog.json'
import configJson from '../src/generated/config.json'
import type { GameConfig, PlayableMovie } from '../src/game/types.ts'
import { Db, type Env } from './db.ts'

export const catalog = catalogJson as unknown as PlayableMovie[]
export const config = configJson as unknown as GameConfig

export type Ctx = {
  db: Db
  env: Env
  config: GameConfig
  catalog: PlayableMovie[]
  now: () => string
}

export function makeCtx(env: Env): Ctx {
  return { db: new Db(env.DB), env, config, catalog, now: () => new Date().toISOString() }
}

/** An error the API returns as `{"error": code}` (contracts/api.md "Errors"). */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}
