// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

interface Rule {
  file: string
  selectors: string[]
  declarations: { property: string; value: string }[]
}

function splitSelectorList(selectorList: string): string[] {
  return splitOutsideGroups(selectorList, ',').map((selector) =>
    selector.trim(),
  )
}

function splitOutsideGroups(text: string, separator: string): string[] {
  const parts = ['']
  let depth = 0
  let quote = ''
  let escaped = false
  for (const character of text) {
    if (quote) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === quote) quote = ''
    } else if (character === '"' || character === "'") quote = character
    else if (character === '(') depth++
    else if (character === ')') depth--
    if (character === separator && depth === 0 && !quote) parts.push('')
    else parts[parts.length - 1] += character
  }
  return parts
}

function parseDeclarations(body: string): Rule['declarations'] {
  return splitOutsideGroups(body, ';')
    .filter((declaration) => declaration.includes(':'))
    .map((declaration) => {
      const colon = declaration.indexOf(':')
      return {
        property: declaration.slice(0, colon).trim(),
        value: declaration.slice(colon + 1).trim(),
      }
    })
}

function parseRules(file: string): Rule[] {
  const source = readFileSync(join('src', file), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  )

  return Array.from(
    source.matchAll(/([^{};]+)\{([^{}]*)\}/g),
    ([, selectorList = '', body = '']) => ({
      file,
      selectors: splitSelectorList(selectorList),
      declarations: parseDeclarations(body),
    }),
  )
}

const rules = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.css'))
  .flatMap(parseRules)

const declarations = rules.flatMap((rule) =>
  rule.declarations.map((declaration) => ({ ...declaration, rule })),
)

function declarationViolations(
  isViolation: (property: string, value: string) => boolean,
): string[] {
  return declarations
    .filter(({ property, value }) => isViolation(property, value))
    .map(
      ({ property, value, rule }) => `src/${rule.file}: ${property}: ${value}`,
    )
}

function globalTokensDeclaredOn(isScope: (selector: string) => boolean) {
  return new Set(
    declarations
      .filter(
        ({ property, rule }) =>
          property.startsWith('--') &&
          rule.file === 'global.css' &&
          rule.selectors.some(isScope),
      )
      .map(({ property }) => property),
  )
}

const TOKENS_SET_INLINE_BY_CODE = new Set(['--ytr-comments-icon'])
const NATIVE_YT_TOKENS = new Set<string>()
const OWN_TOKEN_READ = /var\(\s*(--(?:ytr-|yt-(?!spec-|sys-))[\w-]+)/g

function ownTokenReads(value: string, nativeTokens: Set<string>): string[] {
  return Array.from(
    value.matchAll(OWN_TOKEN_READ),
    ([, token = '']) => token,
  ).filter((token) => !nativeTokens.has(token))
}

function undeclaredOwnTokenReads(): string[] {
  const globalTokens = globalTokensDeclaredOn(() => true)
  const isDeclaredFor = (token: string, file: string) =>
    globalTokens.has(token) ||
    declarations.some(
      ({ property, rule }) => property === token && rule.file === file,
    )

  return declarations.flatMap(({ value, rule }) =>
    ownTokenReads(value, NATIVE_YT_TOKENS)
      .filter(
        (token) =>
          !TOKENS_SET_INLINE_BY_CODE.has(token) &&
          !isDeclaredFor(token, rule.file),
      )
      .map((token) => `src/${rule.file}: ${token}`),
  )
}

const NATIVE_CLASS =
  /^(?:ytd-|tp-yt-|yt-spec-|yt-tab-|yt-page-header-view-model__|yt-chip-cloud-chip-renderer$|ytp-(?:autonav-|menuitem|small-mode$)|yt[A-Z]|tabGroupShape|page-header-view-model-wiz|guide-icon$|count-text$|underline$|input-wrapper$)/
const LEGACY_OWN_CLASS =
  /^(?:yt-collections?__|yt-watch-comment__|yt-watch-tabs__|yt-results-filters$|ytp-sticky-player(?:__|$))/
const LEGACY_PAGE_CLASSES = new Set([
  'secondary-inner',
  'secondary__tabs',
  'primary-inner--sticky',
  'player--sticky',
  'player__video--sticky',
  'player__container--sticky',
  'player__container-inner--sticky',
])

function classNamesIn(selector: string): string[] {
  const withoutValues = selector
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '')
    .replace(/\[[^\]]*\]/g, '')
  return Array.from(
    withoutValues.matchAll(/\.(-?[A-Za-z_][\w-]*)/g),
    ([, name = '']) => name,
  )
}

function isAllowedClass(name: string): boolean {
  return (
    name.startsWith('ytr-') ||
    NATIVE_CLASS.test(name) ||
    LEGACY_OWN_CLASS.test(name) ||
    LEGACY_PAGE_CLASSES.has(name)
  )
}

function genericClassSelectors(): string[] {
  return rules.flatMap((rule) =>
    rule.selectors.flatMap((selector) =>
      classNamesIn(selector)
        .filter((name) => !isAllowedClass(name))
        .map((name) => `src/${rule.file}: .${name}`),
    ),
  )
}

describe('CSS hygiene gate', () => {
  it('reads the rules of the stylesheets in src/', () => {
    expect(rules.map((rule) => rule.file)).toContain('global.css')
    expect(declarations.length).toBeGreaterThan(100)
  })

  it('has no max-width: auto or percentage letter-spacing', () => {
    expect(
      declarationViolations(
        (property, value) =>
          (property === 'max-width' && /^auto\b/.test(value)) ||
          (property === 'letter-spacing' && value.includes('%')),
      ),
    ).toEqual([])
  })

  it('has no var() whose fallback is a bare custom property name', () => {
    expect(
      declarationViolations((_, value) =>
        /var\(\s*--[\w-]+\s*,\s*--/.test(value),
      ),
    ).toEqual([])
  })

  it('has no [light] selector, which YouTube never sets', () => {
    expect(
      rules
        .filter((rule) =>
          rule.selectors.some((selector) => selector.includes('[light]')),
        )
        .map((rule) => `src/${rule.file}: ${rule.selectors.join(', ')}`),
    ).toEqual([])
  })

  it('gives every dark token of global.css a light default on :root', () => {
    const dark = globalTokensDeclaredOn((selector) =>
      selector.includes('[dark]'),
    )
    const light = globalTokensDeclaredOn((selector) => selector === ':root')

    expect(dark.size).toBeGreaterThan(0)
    expect([...dark].filter((token) => !light.has(token))).toEqual([])
  })

  it('reads no own token that neither global.css nor its stylesheet declares', () => {
    expect(undeclaredOwnTokenReads()).toEqual([])
  })

  it('never reads --yt-spec-text-secondary without a fallback', () => {
    expect(
      declarationViolations((_, value) =>
        /var\(\s*--yt-spec-text-secondary\s*\)/.test(value),
      ),
    ).toEqual([])
  })

  it('styles no generic class of ours: every class selector is ytr-, native or a known legacy page class', () => {
    expect(genericClassSelectors()).toEqual([])
  })

  it('rejects a new own yt-/ytp- class while accepting native and listed legacy ones', () => {
    const rejected = ['yt-foo', 'yt-foo__bar', 'ytp-foo', 'ytp-sticky-playerx']
    const accepted = [
      'ytd-browse',
      'yt-spec-icon-shape',
      'ytp-menuitem',
      'yt-collection__title',
      'yt-collections__button',
      'yt-watch-comment__button',
      'ytp-sticky-player__icon',
      'input-wrapper',
    ]

    expect(rejected.filter(isAllowedClass)).toEqual([])
    expect(accepted.filter((name) => !isAllowedClass(name))).toEqual([])
  })

  it('reads class names but not attribute selectors or quoted values', () => {
    expect(
      classNamesIn('a[href*="youtube.com"].ytr-x, img[src$=\'.svg\'] .ytr-y'),
    ).toEqual(['ytr-x', 'ytr-y'])
    expect(classNamesIn('a[href*=youtube.com].ytr-z')).toEqual(['ytr-z'])
    expect(classNamesIn('[title="a]b.c"].ytr-w')).toEqual(['ytr-w'])
  })

  it('does not split on a separator inside an escaped quote', () => {
    expect(
      parseDeclarations('content: "a\\";b"; color: red'),
    ).toEqual([
      { property: 'content', value: '"a\\";b"' },
      { property: 'color', value: 'red' },
    ])
  })

  it('splits declarations only outside parentheses and quotes', () => {
    expect(
      parseDeclarations(
        'mask: url("data:image/svg+xml;base64,AAA") center; color: red; content: "a;b"',
      ),
    ).toEqual([
      { property: 'mask', value: 'url("data:image/svg+xml;base64,AAA") center' },
      { property: 'color', value: 'red' },
      { property: 'content', value: '"a;b"' },
    ])
  })

  it('exempts only allowlisted native --yt-* tokens from the own-token check', () => {
    const value = 'var(--yt-native-thing) var(--yt-own-thing) var(--yt-spec-x)'

    expect(ownTokenReads(value, new Set())).toEqual([
      '--yt-native-thing',
      '--yt-own-thing',
    ])
    expect(ownTokenReads(value, new Set(['--yt-native-thing']))).toEqual([
      '--yt-own-thing',
    ])
  })
})
