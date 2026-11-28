import { describe, expect, it } from 'vitest'

import { features } from '../../src/features/registry'
import { defineFeature, type PageRoute } from '../../src/features/types'

const PAGE_ROUTES: PageRoute[] = [
  'results',
  'watch',
  'subscriptions',
  'collections',
]

describe('feature registry', () => {
  it('registers every feature with its routes, in mount order', () => {
    expect(features.map(({ name, routes }) => [name, routes])).toEqual([
      ['sidebar', 'all'],
      ['search-filters', ['results']],
      ['watch-tabs', ['watch']],
      ['sticky-player', ['watch']],
      ['watch-menu', ['watch']],
      ['comments', ['watch']],
      ['subscriptions', ['subscriptions']],
      ['collections', ['collections']],
    ])
  })

  it('only uses routes the router knows', () => {
    features.forEach((feature) => {
      expect(typeof feature.mount).toBe('function')
      if (feature.routes === 'all') return

      expect(feature.routes.length).toBeGreaterThan(0)
      feature.routes.forEach((route) => expect(PAGE_ROUTES).toContain(route))
    })
  })

  it('defineFeature returns the definition unchanged', () => {
    const feature = { name: 'x', routes: 'all' as const, mount: () => true }

    expect(defineFeature(feature)).toBe(feature)
  })
})
