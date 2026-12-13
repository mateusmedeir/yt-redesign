// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { translate } from '../../src/i18n'

describe('translate', () => {
  it.each(['pt', 'pt-BR', 'pt-PT', 'PT-br'])('answers %s in Portuguese', (lang) => {
    expect(translate('back', lang)).toBe('Voltar')
  })

  it.each(['en', 'en-GB', 'de', '', 'constructor'])(
    'answers %j in English',
    (lang) => {
      expect(translate('back', lang)).toBe('Back')
    },
  )
})
