import { describe, expect, test } from 'vitest'
import { en } from '../../src/i18n/en.ts'
import { es } from '../../src/i18n/es.ts'
import { deviceLanguage, format, langTag, t } from '../../src/i18n/index.ts'
import { loadConfig, readRepoFile } from './helpers.ts'

describe('locale completeness (constitution Principle III)', () => {
  test('en and es have identical key sets', () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort())
  })

  test('no empty values', () => {
    for (const [key, value] of [...Object.entries(en), ...Object.entries(es)]) {
      expect(value.trim(), key).not.toBe('')
    }
  })

  test('every key in the step 1 contract exists, except the ones step 2 removed', () => {
    const contract = readRepoFile('specs/001-classic-mode-prototype/contracts/locale-keys.md')
    const removed = ['reveal.reportText', 'reveal.reportCopied', 'language.en', 'language.es', 'results.changeLanguage', 'start.play']
    const keys = [...contract.matchAll(/^\| `([a-zA-Z.]+)` \|/gm)].map((m) => m[1])
    expect(keys.length).toBeGreaterThan(30)
    for (const key of keys) {
      if (removed.includes(key)) expect(Object.keys(en), key).not.toContain(key)
      else expect(Object.keys(en), key).toContain(key)
    }
  })

  test('every badge has a name and a condition, and every level a name, in both languages', () => {
    const config = loadConfig()
    for (const { id } of config.badges) {
      for (const key of [`badge.${id}.name`, `badge.${id}.condition`]) {
        expect(Object.keys(en), key).toContain(key)
        expect(Object.keys(es), key).toContain(key)
      }
    }
    expect(config.levels.names.length).toBeGreaterThan(0)
    for (const name of config.levels.names) {
      expect(name.en.trim()).not.toBe('')
      expect(name.es.trim()).not.toBe('')
    }
  })

  test('language picker labels stay in their own language', () => {
    expect(en['start.english']).toBe(es['start.english'])
    expect(en['start.spanish']).toBe(es['start.spanish'])
  })
})

describe('formatting', () => {
  test('fills placeholders', () => {
    expect(format('en', 'results.score', { n: 7, total: 10 })).toBe('7 of 10 right')
    expect(format('es', 'results.score', { n: 7, total: 10 })).toBe('7 de 10 correctas')
  })

  test('t returns the raw string', () => {
    expect(t('es', 'nav.play')).toBe('Jugar')
  })

  test('langTag maps to the two variants', () => {
    expect(langTag('en')).toBe('en-US')
    expect(langTag('es')).toBe('es-MX')
  })
})

test("the device's first language picks English or Spanish (013 FR-006)", () => {
  for (const tags of [['en'], ['en-US', 'es-MX'], ['EN-gb']]) expect(deviceLanguage(tags), String(tags)).toBe('en')
  for (const tags of [['es-MX', 'en-US'], ['es'], ['fr-CA', 'en'], ['enm'], [], undefined]) expect(deviceLanguage(tags), String(tags)).toBe('es')
})
