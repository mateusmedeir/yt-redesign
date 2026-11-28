// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('icon assets', () => {
  const source = readFileSync('src/utils/assets.ts', 'utf8')
  const referenced = [...source.matchAll(/'\/assets\/([\w-]+\.svg)'/g)].map(
    (match) => match[1]!,
  )

  it('ships exactly the SVGs the getters point at', () => {
    expect([...referenced].sort()).toEqual(readdirSync('public/assets').sort())
    referenced.forEach((file) =>
      expect(existsSync(`public/assets/${file}`)).toBe(true),
    )
  })
})
