// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { translate, translateNodes, type MessageKey } from '../../src/i18n'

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

function collectViolations(rows: string[][]): string[] {
  return rows.flatMap(([lang, key, expected]) => {
    const actual = translate(key as MessageKey, undefined, lang!)
    return actual === expected ? [] : [`${JSON.stringify(lang)}: got ${actual}`]
  })
}

describe('translate', () => {
  it('answers normalized Portuguese tags in Portuguese', () => {
    const tags = ['pt', 'pt-BR', 'pt-PT', 'PT-br', 'PT_br', ' pt ']
    expect(collectViolations(tags.map((tag) => [tag, 'back', 'Voltar']))).toEqual([])
  })

  it('answers every tag YouTube emits for a new language in that language', () => {
    expect(
      collectViolations([
        ['cs-CZ', 'back', 'Zpět'],
        ['nl-NL', 'back', 'Terug'],
        ['fr-FR', 'moreOptions', 'Autres options'],
        ['fr_CA', 'back', 'Retour'],
        ['de-DE', 'back', 'Zurück'],
        ['it-IT', 'back', 'Indietro'],
        ['pl-PL', 'back', 'Wstecz'],
        ['ru-RU', 'back', 'Назад'],
        ['es-ES', 'moreOptions', 'Más opciones'],
        ['es-419', 'back', 'Atrás'],
        ['th-TH', 'back', 'กลับ'],
        ['tr-TR', 'back', 'Geri'],
        ['ko-KR', 'back', '뒤로'],
        ['vi-VN', 'back', 'Quay lại'],
      ]),
    ).toEqual([])
  })

  it('answers Traditional Chinese tags in Traditional Chinese', () => {
    const tags = ['zh-TW', 'zh_TW', 'zh-Hant', 'zh-Hant-TW', 'zh-Hant-HK', 'zh-HK', 'zh-MO']
    expect(collectViolations(tags.map((tag) => [tag, 'moreOptions', '更多選項']))).toEqual([])
  })

  it('answers Simplified Chinese tags in Simplified Chinese, an explicit hans subtag winning over the region', () => {
    const tags = [
      'zh-CN',
      'zh_CN',
      'zh-Hans',
      'zh-Hans-CN',
      'zh-Hans-HK',
      'zh-Hans-MO',
      'zh-SG',
      'zh',
    ]
    expect(collectViolations(tags.map((tag) => [tag, 'moreOptions', '更多选项']))).toEqual([])
  })

  it('answers unsupported and malformed tags in English', () => {
    const tags = ['en', 'en-GB', 'ja', 'ar', '', '  ', '-', 'constructor', '__proto__', 'toString']
    expect(collectViolations(tags.map((tag) => [tag, 'back', 'Back']))).toEqual([])
  })

  it('ships every locale file with the English keys, non-empty values, and wires it into translate', () => {
    const locales = readLocales()
    const englishKeys = Object.keys(locales.en!).sort()
    const placeholdersOf = (message: unknown) =>
      String(message).match(/\{\w+\}/g)?.sort().join() ?? ''
    const violations: string[] = []
    for (const [locale, messages] of Object.entries(locales)) {
      if (Object.keys(messages).sort().join() !== englishKeys.join()) {
        violations.push(`${locale}: keys differ from en`)
      }
      for (const key of englishKeys) {
        const message = messages[key]
        if (typeof message !== 'string' || message.trim() === '') {
          violations.push(`${locale}.${key}: empty`)
        } else if (translate(key as MessageKey, undefined, locale) !== message) {
          violations.push(`${locale}.${key}: not wired into translate`)
        }
        if (placeholdersOf(message) !== placeholdersOf(locales.en![key])) {
          violations.push(`${locale}.${key}: placeholders differ from en`)
        }
      }
    }
    expect(violations).toEqual([])
  })
})

describe('placeholders', () => {
  it('fill each language in its own word order, once, and only from own params', () => {
    const violations: string[] = []
    const check = (label: string, actual: unknown, expected: unknown) => {
      if (actual !== expected) violations.push(`${label}: got ${String(actual)}`)
    }

    check('en', translate('removeItem', { label: 'Alpha' }, 'en'), 'Remove Alpha')
    check('de', translate('removeItem', { label: 'Alpha' }, 'de-DE'), 'Alpha entfernen')
    check(
      'ko',
      translate('deleteCollectionConfirm', { name: 'Jogos' }, 'ko-KR'),
      'Jogos 컬렉션을 삭제하시겠습니까? 이 작업은 취소할 수 없습니다.',
    )
    check(
      'number',
      translate('collectionNameMaxLength', { max: 100 }, 'en'),
      'Collection name must be 100 characters or fewer',
    )
    check(
      'missing param',
      translate('removeItem', {}, 'en'),
      'Remove {label}',
    )
    check(
      'inherited param',
      translate('removeItem', Object.create({ label: 'inherited' }), 'en'),
      'Remove {label}',
    )
    check(
      'no double interpolation',
      translate('removeItem', { label: '{max}', max: 5 }, 'en'),
      'Remove {max}',
    )

    expect(violations).toEqual([])
  })

  it('translateNodes keeps nodes between the surrounding text', () => {
    const name = { nodeType: 1 } as unknown as Node
    expect(translateNodes('deleteCollectionConfirm', { name }, 'ko')).toEqual([
      name,
      ' 컬렉션을 삭제하시겠습니까? 이 작업은 취소할 수 없습니다.',
    ])
  })
})

describe('translate with a partial locale', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.doUnmock('../../src/i18n/locales/pt.json')
    vi.doUnmock('../../src/i18n/locales/zh-TW.json')
    vi.resetModules()
  })

  it('does not fall back from Traditional to Simplified Chinese', async () => {
    vi.doMock('../../src/i18n/locales/zh-TW.json', () => ({
      default: { back: '返回' },
    }))
    const { translate: partial } = await import('../../src/i18n')

    expect(partial('back', undefined, 'zh-Hant-TW')).toBe('返回')
    expect(partial('moreOptions', undefined, 'zh-Hant-TW')).toBe('More options')
  })

  it('leaves a placeholder named like a prototype member literal', async () => {
    vi.doMock('../../src/i18n/locales/pt.json', () => ({
      default: { removeItem: 'Remover {toString} {constructor}' },
    }))
    const { translate: partial } = await import('../../src/i18n')

    expect(partial('removeItem', { label: 'x' }, 'pt-BR')).toBe(
      'Remover {toString} {constructor}',
    )
  })

  it('falls back to English for the missing key only', async () => {
    vi.doMock('../../src/i18n/locales/pt.json', () => ({
      default: { back: 'Voltar' },
    }))
    const { translate: partial } = await import('../../src/i18n')

    expect(partial('back', undefined, 'pt-BR')).toBe('Voltar')
    expect(partial('moreOptions', undefined, 'pt-BR')).toBe('More options')
  })
})
