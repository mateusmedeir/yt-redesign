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
  const selectors = ['']
  let depth = 0
  for (const character of selectorList) {
    if (character === '(') depth++
    if (character === ')') depth--
    if (character === ',' && depth === 0) selectors.push('')
    else selectors[selectors.length - 1] += character
  }
  return selectors.map((selector) => selector.trim())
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
      declarations: body
        .split(';')
        .filter((declaration) => declaration.includes(':'))
        .map((declaration) => {
          const colon = declaration.indexOf(':')
          return {
            property: declaration.slice(0, colon).trim(),
            value: declaration.slice(colon + 1).trim(),
          }
        }),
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
const OWN_TOKEN_READ = /var\(\s*(--(?:ytr-|yt-(?!spec-|sys-))[\w-]+)/g

function undeclaredOwnTokenReads(): string[] {
  const globalTokens = globalTokensDeclaredOn(() => true)
  const isDeclaredFor = (token: string, file: string) =>
    globalTokens.has(token) ||
    declarations.some(
      ({ property, rule }) => property === token && rule.file === file,
    )

  return declarations.flatMap(({ value, rule }) =>
    Array.from(value.matchAll(OWN_TOKEN_READ), ([, token = '']) => token)
      .filter(
        (token) =>
          !TOKENS_SET_INLINE_BY_CODE.has(token) &&
          !isDeclaredFor(token, rule.file),
      )
      .map((token) => `src/${rule.file}: ${token}`),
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
})
