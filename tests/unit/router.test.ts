import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startRouter } from '../../src/entrypoints/youtube.content/router'
import type { Feature, PageRoute } from '../../src/features/types'
import { pageState, triggerObserver } from '../../src/utils/page-state'

const RESULTS = '<ytd-search></ytd-search>'
const WATCH = '<ytd-watch-flexy></ytd-watch-flexy>'
const SUBSCRIPTIONS = '<ytd-browse page-subtype="subscriptions"></ytd-browse>'
const BROWSE = '<ytd-browse page-subtype="channels"></ytd-browse>'

const HANDLED_KEYS = [
  'yt-collection-selected',
  'ytr-selected-collections-tab',
  'ytr-collection-to-edit',
]

// The observer answers within a tick; the default 50 ms would be idle polling.
const WAIT = { interval: 5 }

describe('parity router', () => {
  let controller: AbortController
  let stop: () => void
  let ready: { first: boolean }
  /** `name:route` of every mount of a page feature. */
  let mounts: string[]
  /** Route given to the global feature, once per router run. */
  let runs: string[]

  const pageFeature = (
    name: string,
    route: PageRoute,
    succeeds: () => boolean = () => true,
  ): Feature => ({
    name,
    routes: [route],
    mount: (context) => {
      mounts.push(`${name}:${context.route}`)
      return succeeds()
    },
  })

  beforeEach(() => {
    mounts = []
    runs = []
    ready = { first: true }
    document.body.innerHTML = '<div id="page-manager"></div>'

    controller = new AbortController()
    stop = startRouter(
      [
        {
          name: 'everywhere',
          routes: 'all',
          mount: ({ route }) => {
            runs.push(route)
            return true
          },
        },
        pageFeature('results', 'results'),
        pageFeature('first', 'watch', () => ready.first),
        pageFeature('second', 'watch'),
        pageFeature('subscriptions', 'subscriptions'),
        pageFeature('collections', 'collections'),
      ],
      controller.signal,
    )
  })

  afterEach(() => {
    stop()
    controller.abort()
  })

  const visit = (path: string) => history.pushState({}, '', path)

  // The global feature runs in the same observer callback as the routing, so
  // once it has run, the page has been routed too.
  async function routerRunsAfter(change: () => void) {
    const before = runs.length
    change()
    await vi.waitFor(() => expect(runs.length).toBeGreaterThan(before), WAIT)
  }

  const mutate = () => routerRunsAfter(triggerObserver)

  const render = (html: string) =>
    routerRunsAfter(() => {
      document.querySelector('#page-manager')!.innerHTML = html
    })

  const seedHandledKeys = () =>
    [...HANDLED_KEYS, 'yt-collections'].forEach((key) =>
      localStorage.setItem(key, 'value'),
    )

  const storedKeys = () => Object.keys(localStorage).sort()

  it.each([
    ['/results?search_query=a', RESULTS, ['results:results']],
    ['/watch?v=a', WATCH, ['first:watch', 'second:watch']],
    ['/feed/subscriptions', SUBSCRIPTIONS, ['subscriptions:subscriptions']],
    ['/feed/channels', BROWSE, ['collections:collections']],
  ])('mounts the features of %s', async (path, html, expected) => {
    visit(path)
    await render(html)

    expect(mounts).toEqual(expected)
    expect(pageState.url).toBe(`https://www.youtube.com${path}`)
  })

  // YouTube keeps the pages left behind in the DOM.
  it('ignores the element of a page whose path is not in the URL', async () => {
    visit('/watch?v=a')
    await render(RESULTS + SUBSCRIPTIONS + WATCH)

    expect(mounts).toEqual(['first:watch', 'second:watch'])
  })

  it.each([
    [
      'results over watch',
      '/results?search_query=youtube.com/watch',
      WATCH + RESULTS,
      ['results:results'],
    ],
    [
      'subscriptions over collections',
      '/feed/channels?from=youtube.com/feed/subscriptions',
      SUBSCRIPTIONS,
      ['subscriptions:subscriptions'],
    ],
  ])(
    'gives priority to %s when both match',
    async (_title, path, html, expected) => {
      visit(path)
      await render(html)

      expect(mounts).toEqual(expected)
    },
  )

  it('waits for the page element before mounting', async () => {
    visit('/watch?v=a')
    await mutate()
    expect(mounts).toEqual([])

    await render(WATCH)
    expect(mounts).toEqual(['first:watch', 'second:watch'])
  })

  it('retries every feature of the route until all of them succeed', async () => {
    ready.first = false
    visit('/watch?v=b')
    await render(WATCH)
    expect(mounts).toEqual(['first:watch', 'second:watch'])
    expect(pageState.url).toBeNull()

    ready.first = true
    mounts = []
    await mutate()
    expect(mounts).toEqual(['first:watch', 'second:watch'])
    expect(pageState.url).toBe('https://www.youtube.com/watch?v=b')

    mounts = []
    await mutate()
    expect(mounts).toEqual([])
  })

  it('clears the one-shot keys and updates the endpoints once a page is handled', async () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<a class="ytr-endpoint" href="https://www.youtube.com/watch?v=c">a</a>',
    )
    seedHandledKeys()
    visit('/watch?v=c')
    await render(WATCH)

    expect(storedKeys()).toEqual(['yt-collections'])
    expect(document.querySelector('.ytr-endpoint')!.className).toContain(
      'ytr-endpoint--active',
    )
  })

  it('clears the one-shot keys on a page without features', async () => {
    seedHandledKeys()
    await mutate()

    expect(storedKeys()).toEqual(['yt-collections'])
    expect(mounts).toEqual([])
  })

  it.each([
    ['the page element is missing', '<div></div>', true],
    ['a feature is not ready', WATCH, false],
  ])('keeps the one-shot keys while %s', async (_title, html, succeeds) => {
    ready.first = succeeds
    seedHandledKeys()
    visit('/watch?v=d')
    await render(html)

    expect(storedKeys()).toEqual([...HANDLED_KEYS, 'yt-collections'].sort())
  })

  it('runs global features on every mutation', async () => {
    await mutate()
    await mutate()

    expect(runs).toEqual(['other', 'other'])
  })

  it('stops observing when stopped', async () => {
    stop()

    // Observers are notified in registration order: once this one has run,
    // a router still observing would have run too.
    let delivered = false
    const sentinel = new MutationObserver(() => {
      delivered = true
    })
    sentinel.observe(document.body, { childList: true })
    triggerObserver()
    await vi.waitFor(() => expect(delivered).toBe(true), WAIT)
    sentinel.disconnect()

    expect(runs).toEqual([])
  })

  it('logs a repeated feature error through logger.warn only once', async () => {
    stop()
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const boom = new Error('boom')
    let mounts = 0

    stop = startRouter(
      [
        {
          name: 'broken',
          routes: 'all',
          mount: () => {
            mounts++
            throw boom
          },
        },
      ],
      controller.signal,
    )

    for (const expectedMounts of [1, 2, 3]) {
      triggerObserver()
      await vi.waitFor(() => expect(mounts).toBe(expectedMounts), WAIT)
    }

    expect(warnSpy.mock.calls).toEqual([['[YTR]', 'router', boom]])
  })
})
