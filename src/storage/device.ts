// Everything the game keeps, on this device only (FR-020). Contract: contracts/device-storage.md.
import type { StartLanguage } from '../game/types.ts'

const LANGUAGE_KEY = 'ntwic.v1.language'
const SEEN_KEY = 'ntwic.v1.seen'

export type SeenMap = Record<string, string>

/** Mirrors every write, so a storage that throws (some private modes) still works for the session. */
const memory = new Map<string, string>()

/** Test hook: forget the in-memory copy. */
export function _resetMemory(): void {
  memory.clear()
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

function read(key: string): string | null {
  try {
    const value = storage()?.getItem(key)
    if (value !== null && value !== undefined) return value
  } catch {
    // fall through to memory
  }
  return memory.get(key) ?? null
}

function write(key: string, value: string): void {
  memory.set(key, value)
  try {
    storage()?.setItem(key, value)
  } catch {
    // memory already holds it
  }
}

function parseJson(raw: string | null): unknown {
  if (raw === null) return undefined
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

/** The last starting language, or null when none is saved or the value is malformed. */
export function loadLanguage(): StartLanguage | null {
  const value = parseJson(read(LANGUAGE_KEY))
  return value === 'en' || value === 'es' ? value : null
}

export function saveLanguage(lang: StartLanguage): void {
  write(LANGUAGE_KEY, JSON.stringify(lang))
}

function readSeen(): SeenMap {
  const value = parseJson(read(SEEN_KEY))
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const seen: SeenMap = {}
  for (const [id, time] of Object.entries(value)) {
    if (typeof time === 'string' && !Number.isNaN(Date.parse(time))) seen[id] = time
  }
  return seen
}

/** Movie ID → ISO time last shown, keeping only IDs in the current catalog (pruned copy is saved). */
export function loadSeen(validIds: Iterable<string>): SeenMap {
  const valid = new Set(validIds)
  const all = readSeen()
  const kept = Object.fromEntries(Object.entries(all).filter(([id]) => valid.has(id)))
  if (Object.keys(kept).length !== Object.keys(all).length) write(SEEN_KEY, JSON.stringify(kept))
  return kept
}

/** Record that a movie's question was shown (research R6: on display, not at round end). */
export function markShown(id: string, now: Date = new Date()): void {
  const seen = readSeen()
  seen[id] = now.toISOString()
  write(SEEN_KEY, JSON.stringify(seen))
}
