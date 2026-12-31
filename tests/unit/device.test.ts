import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { _resetMemory, clearLegacy, loadFilters,
  loadLanguage, loadSound, loadTheme, saveTheme, saveFilters,
  saveLanguage, saveSound, loadWelcomeDue, saveWelcome, forgetPlayer, loadBoardDeclined, saveBoardDeclined } from '../../src/storage/device.ts'

class FakeStorage {
  data = new Map<string, string>()
  getItem(k: string) {
    return this.data.has(k) ? this.data.get(k)! : null
  }
  setItem(k: string, v: string) {
    this.data.set(k, String(v))
  }
  removeItem(k: string) {
    this.data.delete(k)
  }
}

class ThrowingStorage {
  getItem(): string | null {
    throw new DOMException('denied', 'SecurityError')
  }
  setItem(): void {
    throw new DOMException('quota', 'QuotaExceededError')
  }
  removeItem(): void {
    throw new DOMException('denied', 'SecurityError')
  }
}

let store: FakeStorage

beforeEach(() => {
  _resetMemory()
  store = new FakeStorage()
  vi.stubGlobal('localStorage', store)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('language (contracts/device-storage.md, ntwic.v1.language)', () => {
  test('nothing saved gives null (no language preselected)', () => {
    expect(loadLanguage()).toBeNull()
  })

  test('round-trips en and es under the v1 key', () => {
    saveLanguage('es')
    expect(store.getItem('ntwic.v1.language')).toBe('"es"')
    expect(loadLanguage()).toBe('es')
    saveLanguage('en')
    expect(loadLanguage()).toBe('en')
  })

  test('a malformed value gives the default', () => {
    for (const bad of ['fr', '"fr"', 'es', '{', '""', 'null']) {
      store.setItem('ntwic.v1.language', bad)
      expect(loadLanguage(), bad).toBeNull()
    }
  })

  test('a throwing localStorage falls back to memory without errors', () => {
    vi.stubGlobal('localStorage', new ThrowingStorage())
    expect(loadLanguage()).toBeNull()
    expect(() => saveLanguage('es')).not.toThrow()
    expect(loadLanguage()).toBe('es')
  })

  test('no localStorage at all also falls back to memory', () => {
    vi.stubGlobal('localStorage', undefined)
    saveLanguage('en')
    expect(loadLanguage()).toBe('en')
  })
})

describe('legacy keys (step 1 ntwic.v1.seen)', () => {
  test('clearLegacy deletes the old seen map and mode, and keeps the language', () => {
    store.setItem('ntwic.v1.mode', '"survival"')
    store.setItem('ntwic.v1.seen', JSON.stringify({ 'home-alone-1990': '2027-01-03T19:22:05Z' }))
    saveLanguage('es')
    clearLegacy()
    expect(store.getItem('ntwic.v1.seen')).toBeNull()
    expect(store.getItem('ntwic.v1.mode')).toBeNull()
    expect(loadLanguage()).toBe('es')
  })

  test('a throwing localStorage does not break clearLegacy', () => {
    vi.stubGlobal('localStorage', new ThrowingStorage())
    expect(() => clearLegacy()).not.toThrow()
  })
})

describe('filters (005 FR-006)', () => {
  const decades = ['before-1980', '1980s', '1990s', '2000s']
  test('none by default, or when the saved value is malformed', () => {
    for (const bad of [null, '{', 'null', '[]', '{"decades":"1990s","ratings":[]}']) {
      if (bad !== null) store.setItem('ntwic.v1.filters', bad)
      expect(loadFilters(decades), String(bad)).toEqual({ decades: [], ratings: [] })
    }
  })
  test('round-trips, and drops options that no longer exist', () => {
    saveFilters({ decades: ['1990s'], ratings: ['G', 'PG'] })
    expect(loadFilters(decades)).toEqual({ decades: ['1990s'], ratings: ['G', 'PG'] })
    expect(loadFilters(['2000s'])).toEqual({ decades: [], ratings: ['G', 'PG'] })
  })
})

test('sound is off until it is turned on, and stays as it was left', () => {
  expect(loadSound()).toBe(false)
  saveSound(true)
  expect(loadSound()).toBe(true)
  saveSound(false)
  expect(loadSound()).toBe(false)
})

test('the look is automatic until one is chosen, and again after choosing that (013 FR-003)', () => {
  expect(loadTheme()).toBe('auto')
  saveTheme('dark')
  expect(loadTheme()).toBe('dark')
  saveTheme('auto')
  expect(loadTheme()).toBe('auto')
  expect(store.getItem('ntwic.v1.theme')).toBeNull()
  store.setItem('ntwic.v1.theme', 'purple')
  expect(loadTheme()).toBe('auto')
})

test('a player the server no longer has leaves nothing behind but the settings (015 FR-009)', () => {
  saveSound(true)
  saveBoardDeclined()
  saveWelcome('done')
  forgetPlayer()
  expect(loadWelcomeDue(false)).toBe(true)
  expect(loadBoardDeclined()).toBe(false)
  expect(loadSound()).toBe(true)
})

test('the welcome is due for a new player until answered, never for one from before it (015 FR-001)', () => {
  expect(loadWelcomeDue(true)).toBe(true)
  expect(loadWelcomeDue(false)).toBe(false)
  saveWelcome('due')
  expect(loadWelcomeDue(false)).toBe(true) // a reload before answering
  saveWelcome('done')
  expect(loadWelcomeDue(true)).toBe(false)
})
