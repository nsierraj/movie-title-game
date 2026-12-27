import { describe, expect, test } from 'vitest'
import { normalize } from '../../src/game/normalize.ts'

describe('normalize (research R4)', () => {
  test('ignores accents and case', () => {
    expect(normalize('Rápido y furioso')).toBe(normalize('rapido Y FURIOSO'))
  })

  test('ignores inverted and closing marks and other punctuation', () => {
    expect(normalize('¡Rápido y furioso!')).toBe(normalize('Rapido y furioso'))
    expect(normalize('¿Qué pasó ayer?')).toBe(normalize('Que paso ayer'))
    expect(normalize('Señora Doubtfire, papá de por vida')).toBe(normalize('Senora Doubtfire papa de por vida'))
  })

  test('collapses whitespace', () => {
    expect(normalize('  Duro   de\tmatar ')).toBe('duro de matar')
  })

  test('keeps articles', () => {
    expect(normalize('La cruda')).not.toBe(normalize('Cruda'))
  })

  test('keeps distinct titles distinct', () => {
    expect(normalize('¿Y dónde está el piloto?')).not.toBe(normalize('¿Y dónde está el policía?'))
  })
})
