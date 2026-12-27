import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startRouter } from '../../src/entrypoints/youtube.content/router'
import type { Feature } from '../../src/features/types'
import type { PageRoute } from '../../src/youtube/routes'
import {
  notifyRouteRefresh,
  pageState,
  triggerObserver,
} from '../../src/utils/page-state'
import { afterMutations, WAIT } from '../wait'

const RESULTS = '<ytd-search></ytd-search>'
const WATCH = '<ytd-watch-flexy></ytd-watch-flexy>'
const SUBSCRIPTIONS = '<ytd-browse page-subtype="subscriptions"></ytd-browse>'
const BROWSE = '<ytd-browse page-subtype="channels"></ytd-browse>'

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
        pageFeature('channel', 'channel'),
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

  it.each([
    ['/results?search_query=a', RESULTS, ['results:results']],
    ['/watch?v=a', WATCH, ['first:watch', 'second:watch']],
    ['/feed/subscriptions', SUBSCRIPTIONS, ['subscriptions:subscriptions']],
    ['/feed/channels', BROWSE, ['collections:collections']],
    ['/@YouTube/videos', BROWSE, ['channel:channel']],
    ['/channel/UCx', BROWSE, ['channel:channel']],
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

  const CHANNEL_URL = 'https://www.youtube.com/@YouTube'
  const HOME_PAGE = '<ytd-browse page-subtype="home"></ytd-browse>'
  const CHANNEL_PAGE = '<ytd-browse page-subtype="channels" hidden></ytd-browse>'

  const navigationEvent = (name: 'yt-navigate-start' | 'yt-navigate-finish') =>
    window.dispatchEvent(new Event(name))

  it('handles a channel URL with no channel page on first load once a page is shown', async () => {
    visit('/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ')
    await render('<ytd-browse page-subtype="music"></ytd-browse>')

    expect(mounts).toEqual([])
    expect(pageState.url).toBe(
      'https://www.youtube.com/channel/UC-9-kyTW8ZkZNDHQJ6FgpwQ',
    )
  })

  it('does not conclude a channel URL while only a hidden page exists', async () => {
    visit('/@YouTube')
    await render('<ytd-browse page-subtype="home" hidden></ytd-browse>')

    expect(mounts).toEqual([])
    expect(pageState.url).toBeNull()
  })

  const settle = () => vi.advanceTimersByTimeAsync(1100)

  describe('with YouTube navigation events', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('keeps retrying while the previous page is shown and mounts the channel once it is', async () => {
      navigationEvent('yt-navigate-start')
      visit('/@YouTube')
      document.querySelector('#page-manager')!.innerHTML = HOME_PAGE + CHANNEL_PAGE
      await vi.advanceTimersByTimeAsync(10)

      expect(mounts).toEqual([])
      expect(pageState.url).toBeNull()

      document.querySelector('#page-manager')!.innerHTML =
        '<ytd-browse page-subtype="home" hidden></ytd-browse><ytd-browse page-subtype="channels"></ytd-browse>'
      await vi.advanceTimersByTimeAsync(10)

      expect(mounts).toEqual(['channel:channel'])
      expect(pageState.url).toBe(CHANNEL_URL)
    })

    it('still mounts the channel when YouTube shows it after yt-navigate-finish', async () => {
      navigationEvent('yt-navigate-start')
      visit('/@YouTube')
      document.querySelector('#page-manager')!.innerHTML = HOME_PAGE + CHANNEL_PAGE
      await vi.advanceTimersByTimeAsync(10)
      navigationEvent('yt-navigate-finish')
      await vi.advanceTimersByTimeAsync(100)

      expect(mounts).toEqual([])
      expect(pageState.url).toBeNull()

      document.querySelector('#page-manager')!.innerHTML =
        '<ytd-browse page-subtype="home" hidden></ytd-browse><ytd-browse page-subtype="channels"></ytd-browse>'
      await settle()

      expect(mounts).toEqual(['channel:channel'])
      expect(pageState.url).toBe(CHANNEL_URL)
    })

    it('concludes a channel URL with no channel page only after YouTube finished navigating and settled', async () => {
      navigationEvent('yt-navigate-start')
      visit('/@YouTube/live')
      document.querySelector('#page-manager')!.innerHTML = HOME_PAGE
      await vi.advanceTimersByTimeAsync(10)
      expect(pageState.url).toBeNull()

      navigationEvent('yt-navigate-finish')
      await vi.advanceTimersByTimeAsync(100)
      expect(pageState.url).toBeNull()

      await settle()

      expect(mounts).toEqual([])
      expect(pageState.url).toBe('https://www.youtube.com/@YouTube/live')
    })

    it('ignores a finish that belongs to another URL', async () => {
      navigationEvent('yt-navigate-start')
      visit('/@YouTube')
      document.querySelector('#page-manager')!.innerHTML = HOME_PAGE
      navigationEvent('yt-navigate-finish')
      await settle()
      expect(pageState.url).toBe(CHANNEL_URL)

      navigationEvent('yt-navigate-start')
      visit('/@LofiGirl/live')
      document.querySelector('#page-manager')!.innerHTML = HOME_PAGE + ' '
      await settle()

      expect(pageState.url).toBe(CHANNEL_URL)
    })
  })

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

  it('clears the selected collection and updates the endpoints once a page is handled', async () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<a class="ytr-endpoint" href="https://www.youtube.com/watch?v=c">a</a>',
    )
    pageState.selectedCollection = 'Gaming'
    visit('/watch?v=c')
    await render(WATCH)

    expect(pageState.selectedCollection).toBeNull()
    expect(document.querySelector('.ytr-endpoint')!.className).toContain(
      'ytr-endpoint--active',
    )
  })

  it('clears the selected collection on a page without features', async () => {
    pageState.selectedCollection = 'Gaming'
    await mutate()

    expect(pageState.selectedCollection).toBeNull()
    expect(mounts).toEqual([])
  })

  it.each([
    ['the page element is missing', '<div></div>', true],
    ['a feature is not ready', WATCH, false],
  ])('keeps the selected collection while %s', async (_title, html, succeeds) => {
    ready.first = succeeds
    pageState.selectedCollection = 'Gaming'
    visit('/watch?v=d')
    await render(html)

    expect(pageState.selectedCollection).toBe('Gaming')
  })

  it('runs global features on every mutation', async () => {
    await mutate()
    await mutate()

    expect(runs).toEqual(['other', 'other'])
  })

  it('handles the page again after notifyRouteRefresh', async () => {
    visit('/results?search_query=a')
    await render(RESULTS)
    expect(pageState.url).not.toBeNull()
    mounts.length = 0

    await routerRunsAfter(notifyRouteRefresh)

    expect(mounts).toEqual(['results:results'])
  })

  it('stops observing when stopped', async () => {
    stop()

    await afterMutations(document.body, triggerObserver, { childList: true })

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
