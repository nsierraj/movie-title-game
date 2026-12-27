import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { _resetMemory, loadLanguage, loadSeen, markShown, saveLanguage } from '../../src/storage/device.ts'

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

describe('seen (contracts/device-storage.md, ntwic.v1.seen)', () => {
  const ids = ['home-alone-1990', 'die-hard-1988', 'airplane-1980']

  test('empty by default', () => {
    expect(loadSeen(ids)).toEqual({})
  })

  test('markShown round-trips an ISO time per movie', () => {
    markShown('home-alone-1990', new Date('2027-01-03T19:22:05Z'))
    markShown('die-hard-1988', new Date('2027-01-03T19:23:00Z'))
    expect(JSON.parse(store.getItem('ntwic.v1.seen')!)).toEqual({
      'home-alone-1990': '2027-01-03T19:22:05.000Z',
      'die-hard-1988': '2027-01-03T19:23:00.000Z',
    })
    expect(loadSeen(ids)).toEqual({
      'home-alone-1990': '2027-01-03T19:22:05.000Z',
      'die-hard-1988': '2027-01-03T19:23:00.000Z',
    })
  })

  test('showing a movie again updates its time', () => {
    markShown('airplane-1980', new Date('2027-01-01T00:00:00Z'))
    markShown('airplane-1980', new Date('2027-02-01T00:00:00Z'))
    expect(loadSeen(ids)['airplane-1980']).toBe('2027-02-01T00:00:00.000Z')
  })

  test('malformed JSON gives an empty map', () => {
    for (const bad of ['{', '[]', '"x"', '42', 'null']) {
      store.setItem('ntwic.v1.seen', bad)
      expect(loadSeen(ids), bad).toEqual({})
    }
  })

  test('entries with a bad time are dropped, good ones kept', () => {
    store.setItem('ntwic.v1.seen', JSON.stringify({ 'home-alone-1990': 'yesterday', 'die-hard-1988': '2027-01-03T19:22:05Z', 'airplane-1980': 7 }))
    expect(loadSeen(ids)).toEqual({ 'die-hard-1988': '2027-01-03T19:22:05Z' })
  })

  test('ids not in the current catalog are pruned on load, and the pruned map is saved', () => {
    store.setItem('ntwic.v1.seen', JSON.stringify({ 'home-alone-1990': '2027-01-03T19:22:05Z', 'gone-1999': '2027-01-03T19:22:05Z' }))
    expect(loadSeen(ids)).toEqual({ 'home-alone-1990': '2027-01-03T19:22:05Z' })
    expect(JSON.parse(store.getItem('ntwic.v1.seen')!)).toEqual({ 'home-alone-1990': '2027-01-03T19:22:05Z' })
  })

  test('a throwing localStorage keeps seen in memory for the session', () => {
    vi.stubGlobal('localStorage', new ThrowingStorage())
    expect(() => markShown('die-hard-1988', new Date('2027-01-03T00:00:00Z'))).not.toThrow()
    expect(loadSeen(ids)).toEqual({ 'die-hard-1988': '2027-01-03T00:00:00.000Z' })
  })
})
