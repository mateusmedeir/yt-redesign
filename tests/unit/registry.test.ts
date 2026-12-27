import { describe, expect, it, vi } from 'vitest'

import {
  PAGE_ROUTES,
  startRouter,
} from '../../src/entrypoints/youtube.content/router'
import { features } from '../../src/features/registry'
import { triggerObserver } from '../../src/utils/page-state'
import { WAIT } from '../wait'

const PAGES = {
  results: ['/results?search_query=a', '<ytd-search></ytd-search>'],
  watch: ['/watch?v=a', '<ytd-watch-flexy></ytd-watch-flexy>'],
  subscriptions: [
    '/feed/subscriptions',
    '<ytd-browse page-subtype="subscriptions"></ytd-browse>',
  ],
  collections: ['/feed/channels', '<ytd-browse></ytd-browse>'],
  channel: ['/@YouTube', '<ytd-browse page-subtype="channels"></ytd-browse>'],
} as const

/** Runs the router once on a page, with the real registry and inert mounts. */
async function mountedOn(route: keyof typeof PAGES) {
  const [path, html] = PAGES[route]
  for (const feature of features) {
    vi.spyOn(feature, 'mount').mockImplementation((context) => {
      // Each mount leaves a mark. In <head>, which the router does not
      // observe: in <body> it would run the router again.
      const marker = document.createElement('meta')
      marker.dataset.ytrMounted = `${feature.name}:${context.route}`
      document.head.append(marker)
      return true
    })
  }
  /** `name:route` of every mark, in the order the page was changed. */
  const marks = () =>
    Array.from(
      document.querySelectorAll<HTMLElement>('[data-ytr-mounted]'),
      (marker) => marker.dataset.ytrMounted,
    )

  history.pushState({}, '', path)
  document.body.innerHTML = `<div id="page-manager">${html}</div>`
  const controller = new AbortController()
  const stop = startRouter(features, controller.signal)
  try {
    triggerObserver()
    await vi.waitFor(
      () => expect(marks().length).toBeGreaterThan(1),
      WAIT,
    )
    return marks()
  } finally {
    stop()
    controller.abort()
  }
}

describe('feature registry', () => {
  // The sidebar and header run first, on every mutation. The order of the
  // watch features is the order in which they change the page.
  it.each([
    ['results', ['search-filters:results']],
    [
      'watch',
      [
        'watch-tabs:watch',
        'sticky-player:watch',
        'player-settings-menu:watch',
        'watch-menu:watch',
        'comments:watch',
      ],
    ],
    ['subscriptions', ['subscriptions:subscriptions']],
    ['collections', ['collections:collections']],
    ['channel', ['channel:channel']],
  ] as const)(
    'mounts the sidebar, the header and then the %s features in order',
    async (route, expected) => {
      expect(await mountedOn(route)).toEqual([
        'sidebar:other',
        'header:other',
        ...expected,
      ])
    },
  )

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
