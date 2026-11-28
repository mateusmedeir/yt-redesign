// @vitest-environment node
import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'

import { icons } from '../../src/utils/assets'

describe('icons', () => {
  it('returns one extension URL for each SVG in public/assets', () => {
    const urls = Object.values(icons).map((getter) => new URL(getter()))

    urls.forEach((url) => {
      expect(url.protocol).toBe('chrome-extension:')
      expect(url.host).toBe(fakeBrowser.runtime.id)
    })
    expect(urls.map((url) => url.pathname).sort()).toEqual(
      readdirSync('public/assets')
        .map((file) => `/assets/${file}`)
        .sort(),
    )
  })
})
