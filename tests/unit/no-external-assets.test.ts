// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

type Rules = Record<string, RegExp>

// Checked in every stylesheet and script.
const CSS_RULES: Rules = {
  // `@import "…"`, `@import url(…)` and `url(…)` pointing at another origin.
  'external CSS @import or url()':
    /(@import\s+(url\(\s*)?|url\(\s*)['"]?\s*(https?:)?\/\//i,
}

// Checked in scripts outside src/remote/, the only module allowed to use the
// network.
const SCRIPT_RULES: Rules = {
  'fetch()': /\bfetch\s*\(/,
  XMLHttpRequest: /\bXMLHttpRequest\b/,
  WebSocket: /\bWebSocket\b/,
  'new EventSource': /\bnew\s+EventSource\b/,
  // `.src = '…'`, `{ src: '…' }` and `<img src="…">` / `<script src="…">`.
  'external src': /\bsrc\s*[:=]\s*\\?['"`]\s*(https?:)?\/\//i,
  'external src attribute':
    /setAttribute\(\s*['"`]src['"`]\s*,\s*['"`]\s*(https?:)?\/\//i,
}

const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(
  (file) => /\.(css|ts)$/.test(file),
)

function violationsIn(file: string): string[] {
  const source = readFileSync(join('src', file), 'utf8')
  const usesNetworkRules =
    file.endsWith('.ts') && !file.startsWith(`remote${sep}`)

  return Object.entries({
    ...CSS_RULES,
    ...(usesNetworkRules && SCRIPT_RULES),
  })
    .filter(([, pattern]) => pattern.test(source))
    .map(([rule]) => `src/${file}: ${rule}`)
}

describe('network use in src/', () => {
  it('has no external CSS asset, network API or external src outside src/remote/', () => {
    expect(files).toContain('global.css')
    expect(files).toContain(join('entrypoints', 'background.ts'))

    expect(files.flatMap(violationsIn)).toEqual([])
  })
})
