// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { translate, type MessageKey } from '../../src/i18n'

const LOCALES_DIR = new URL('../../src/i18n/locales/', import.meta.url)

function readLocales(): Record<string, Record<string, unknown>> {
  return Object.fromEntries(
    readdirSync(LOCALES_DIR)
      .filter((file) => file.endsWith('.json'))
      .map((file) => [
        file.replace('.json', ''),
        JSON.parse(readFileSync(new URL(file, LOCALES_DIR), 'utf8')),
      ]),
  )
}

describe('translate', () => {
  it.each(['pt', 'pt-BR', 'pt-PT', 'PT-br', 'PT_br', ' pt '])(
    'answers %j in Portuguese',
    (lang) => {
      expect(translate('back', lang)).toBe('Voltar')
    },
  )

  it.each(['en', 'en-GB', 'ja', 'ar', '', '  ', '-', 'constructor', '__proto__', 'toString'])(
    'answers %j in English',
    (lang) => {
      expect(translate('back', lang)).toBe('Back')
    },
  )

  it('ships every locale file with the English keys, non-empty values, and wires it into translate', () => {
    const locales = readLocales()
    const englishKeys = Object.keys(locales.en!).sort()
    const violations: string[] = []
    for (const [locale, messages] of Object.entries(locales)) {
      if (Object.keys(messages).sort().join() !== englishKeys.join()) {
        violations.push(`${locale}: keys differ from en`)
      }
      for (const key of englishKeys) {
        const message = messages[key]
        if (typeof message !== 'string' || message.trim() === '') {
          violations.push(`${locale}.${key}: empty`)
        } else if (translate(key as MessageKey, locale) !== message) {
          violations.push(`${locale}.${key}: not wired into translate`)
        }
      }
    }
    expect(violations).toEqual([])
  })
})

describe('translate with a partial locale', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.doUnmock('../../src/i18n/locales/pt.json')
    vi.resetModules()
  })

  it('falls back to English for the missing key only', async () => {
    vi.doMock('../../src/i18n/locales/pt.json', () => ({
      default: { back: 'Voltar' },
    }))
    const { translate: partial } = await import('../../src/i18n')

    expect(partial('back', 'pt-BR')).toBe('Voltar')
    expect(partial('moreOptions', 'pt-BR')).toBe('More options')
  })
})
