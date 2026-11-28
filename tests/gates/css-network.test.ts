// @vitest-environment node
// Policy gate for the files ESLint cannot read: no stylesheet or HTML page in
// src/ loads anything from another origin. Scripts are covered by the network
// rules in eslint.config.js.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

type Rules = Record<string, RegExp>

const CSS_RULES: Rules = {
  // `@import "…"`, `@import url(…)` and `url(…)` pointing at another origin.
  'external CSS @import or url()':
    /(@import\s+(url\(\s*)?|url\(\s*)['"]?\s*(https?:)?\/\//i,
}

// Pages can also hold a <style> block.
const HTML_RULES: Rules = {
  ...CSS_RULES,
  'external src, srcset or href':
    /\s(src|srcset|href)\s*=\s*['"]?\s*(https?:)?\/\//i,
}

const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(
  (file) => /\.(css|html)$/.test(file),
)

function violationsIn(file: string): string[] {
  const source = readFileSync(join('src', file), 'utf8')
  const rules = file.endsWith('.html') ? HTML_RULES : CSS_RULES

  return Object.entries(rules)
    .filter(([, pattern]) => pattern.test(source))
    .map(([rule]) => `src/${file}: ${rule}`)
}

describe('CSS and HTML network gate', () => {
  it('has no external @import, url(), src or href in the CSS and HTML of src/', () => {
    expect(files).toContain('global.css')

    expect(files.flatMap(violationsIn)).toEqual([])
  })
})
