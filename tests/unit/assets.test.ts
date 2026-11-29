// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { icons } from '../../src/utils/assets'

const ICONS_DIR = 'src/assets/icons'
const SVG_DATA_PREFIX = 'data:image/svg+xml,'

describe('icons', () => {
  it('returns each SVG of src/assets/icons inlined as a data URL', () => {
    const urls = Object.values(icons).map((getter) => getter())

    expect(
      urls.filter((url) => !url.startsWith(SVG_DATA_PREFIX)),
    ).toEqual([])
    expect(
      urls
        .map((url) => decodeURIComponent(url.slice(SVG_DATA_PREFIX.length)))
        .sort(),
    ).toEqual(
      readdirSync(ICONS_DIR)
        .map((file) => readFileSync(join(ICONS_DIR, file), 'utf8'))
        .sort(),
    )
  })
})
