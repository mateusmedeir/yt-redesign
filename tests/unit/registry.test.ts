import { describe, expect, it, vi } from 'vitest'

import { startRouter } from '../../src/entrypoints/youtube.content/router'
import { features } from '../../src/features/registry'
import { visitPage } from '../navigation'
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

  visitPage(path)
  document.body.innerHTML = `<ytd-app><div id="page-manager">${html}</div></ytd-app>`
  const controller = new AbortController()
  const stop = startRouter(features, controller.signal)
  try {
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
  // The sidebar and header run first. The order of the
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

  it('exposes mount on every feature', () => {
    const missing = features.filter(
      (feature) => typeof feature.mount !== 'function',
    )

    expect(missing).toEqual([])
  })
})
