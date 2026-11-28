// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// `@import "…"`, `@import url(…)` and `url(…)` pointing at another origin.
const EXTERNAL =
  /(@import\s+(url\(\s*)?|url\(\s*)['"]?\s*(https?:)?\/\//i

const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.(css|ts)$/.test(file))
  .map((file) => join('src', file))

describe('external assets', () => {
  it('scans the sources', () => {
    expect(files).toContain(join('src', 'global.css'))
  })

  it.each(files)('%s loads nothing from the network', (file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(EXTERNAL)
  })
})
