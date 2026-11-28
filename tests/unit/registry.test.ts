// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { PAGE_ROUTES } from '../../src/entrypoints/youtube.content/router'
import { features } from '../../src/features/registry'

describe('feature registry', () => {
  it('gives every feature a unique name', () => {
    const names = features.map((feature) => feature.name)

    expect(names.length).toBeGreaterThan(0)
    expect(new Set(names).size).toBe(names.length)
  })

  it('only uses routes the router can dispatch', () => {
    const dispatched = PAGE_ROUTES.map((page) => page.route)

    const invalid = features.flatMap(({ name, routes }) => {
      if (routes === 'all') return []
      if (routes.length === 0) return [`${name}: no route`]

      return routes
        .filter((route) => !dispatched.includes(route))
        .map((route) => `${name}: ${route}`)
    })

    expect(invalid).toEqual([])
  })

  it('exposes mount on every feature', () => {
    const missing = features.filter(
      (feature) => typeof feature.mount !== 'function',
    )

    expect(missing).toEqual([])
  })
})
