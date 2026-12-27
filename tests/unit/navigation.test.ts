import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createEndpoint,
  redirectToEndpoint,
} from '../../src/features/sidebar/endpoint'
import {
  type NavigationEvent,
  navigateViaYouTube,
  notifyRouteRefresh,
  observeNavigation,
} from '../../src/youtube/navigation'
import { countRouteRefreshes, flushRouteRefreshes } from '../navigation'

const CONFIRMATION_WINDOW_MS = 500

type Start = 'immediately' | 'after 100 ms' | 'never'

let app: HTMLElement
let received: CustomEvent[]

function mountApp(start: Start, startEvent = 'yt-navigate-start'): void {
  app = document.createElement('ytd-app')
  document.body.appendChild(app)
  received = []
  app.addEventListener('yt-navigate', (event) => {
    received.push(event as CustomEvent)
    const announce = () => window.dispatchEvent(new Event(startEvent))
    if (start === 'immediately') announce()
    if (start === 'after 100 ms') setTimeout(announce, 100)
  })
}

async function settle<T>(pending: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(CONFIRMATION_WINDOW_MS)
  return pending
}

function stubLocationHref() {
  return vi.spyOn(window.location, 'href', 'set').mockImplementation(() => {})
}

beforeEach(() => {
  vi.useFakeTimers()
  document.body.innerHTML = ''
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  delete (globalThis as { cloneInto?: unknown }).cloneInto
})

describe('navigateViaYouTube', () => {
  it('asks ytd-app for the Channels browse page and reports the confirmed start', async () => {
    mountApp('immediately')

    expect(await navigateViaYouTube('/feed/channels')).toBe(true)

    expect(received).toHaveLength(1)
    expect(received[0]!.bubbles).toBe(true)
    expect(received[0]!.composed).toBe(true)
    expect(received[0]!.detail.endpoint.browseEndpoint.browseId).toBe(
      'FEchannels',
    )
    expect(
      received[0]!.detail.endpoint.commandMetadata.webCommandMetadata.url,
    ).toBe('/feed/channels')
  })

  it('shares the payload through cloneInto when the browser provides it', async () => {
    mountApp('immediately')
    const cloned = { endpoint: 'cloned' }
    const sharedWith: unknown[] = []
    ;(globalThis as { cloneInto?: unknown }).cloneInto = (
      _payload: unknown,
      scope: unknown,
    ) => {
      sharedWith.push(scope)
      return cloned
    }

    await navigateViaYouTube('/feed/channels')

    expect(sharedWith[0] === document.defaultView).toBe(true)
    expect(received[0]!.detail).toBe(cloned)
  })

  it('confirms a start that arrives after dispatchEvent returned', async () => {
    mountApp('after 100 ms')

    expect(await settle(navigateViaYouTube('/feed/channels'))).toBe(true)
  })

  it('confirms the finish event when the start was missed', async () => {
    mountApp('after 100 ms', 'yt-navigate-finish')

    expect(await settle(navigateViaYouTube('/feed/channels'))).toBe(true)
  })

  it('reports false when YouTube does not start the navigation in time', async () => {
    mountApp('never')

    expect(await settle(navigateViaYouTube('/feed/channels'))).toBe(false)
  })

  it.each<Start>(['immediately', 'never'])(
    'stops listening for the navigation events once it settled (%s)',
    async (start) => {
      mountApp(start)
      const signals: AbortSignal[] = []
      const addListener = window.addEventListener.bind(window)
      vi.spyOn(window, 'addEventListener').mockImplementation(
        (type: string, listener: unknown, options?: unknown) => {
          const signal = (options as AddEventListenerOptions | undefined)?.signal
          if (type.startsWith('yt-navigate') && signal) signals.push(signal)
          addListener(type, listener as EventListener, options as boolean)
        },
      )

      await settle(navigateViaYouTube('/feed/channels'))

      expect(signals.length).toBeGreaterThan(0)
      expect(signals.every((signal) => signal.aborted)).toBe(true)
    },
  )

  it('refuses routes outside the static map without dispatching', async () => {
    mountApp('immediately')

    expect(await navigateViaYouTube('/feed/history')).toBe(false)
    expect(received).toHaveLength(0)
  })

  it('asks ytd-app for the Subscriptions browse page', async () => {
    mountApp('immediately')

    expect(await navigateViaYouTube('/feed/subscriptions')).toBe(true)

    expect(received[0]!.detail.endpoint.browseEndpoint.browseId).toBe(
      'FEsubscriptions',
    )
  })

  it.each(['constructor', 'toString', '__proto__'])(
    'never treats the prototype key %s as a route',
    async (key) => {
      mountApp('immediately')

      expect(await navigateViaYouTube(key)).toBe(false)
      expect(received).toHaveLength(0)
    },
  )

  it('reports false when ytd-app is missing', async () => {
    expect(await navigateViaYouTube('/feed/channels')).toBe(false)
  })
})

describe('redirectToEndpoint', () => {
  it('stays on the page and routes it again when YouTube accepts the navigation', async () => {
    mountApp('immediately')
    const refreshes = countRouteRefreshes()
    const assign = stubLocationHref()

    expect(await redirectToEndpoint('/feed/channels')).toBe(true)

    expect(assign).not.toHaveBeenCalled()
    await flushRouteRefreshes()
    expect(refreshes()).toBe(1)
  })

  it('never loads the page when the start arrives late', async () => {
    mountApp('after 100 ms')
    const refreshes = countRouteRefreshes()
    const assign = stubLocationHref()

    expect(await settle(redirectToEndpoint('/feed/channels'))).toBe(true)

    expect(assign).not.toHaveBeenCalled()
    await flushRouteRefreshes()
    expect(refreshes()).toBe(1)
  })

  it('does not load the page before the confirmation window ends', async () => {
    mountApp('never')
    const assign = stubLocationHref()

    const pending = redirectToEndpoint('/feed/channels')
    await vi.advanceTimersByTimeAsync(CONFIRMATION_WINDOW_MS - 1)
    expect(assign).not.toHaveBeenCalled()

    await settle(pending)
  })

  it.each([
    ['ytd-app is missing', false],
    ['the navigation never starts', true],
  ])('loads the page and does not route the leaving page again when %s', async (_, withApp) => {
    if (withApp) mountApp('never')
    const refreshes = countRouteRefreshes()
    const assign = stubLocationHref()

    expect(await settle(redirectToEndpoint('/feed/channels'))).toBe(false)

    expect(assign).toHaveBeenCalledWith('/feed/channels')
    expect(refreshes()).toBe(0)
  })
})

describe('redirectToEndpoint on a cold load', () => {
  it('clicks the native mini guide link while the drawer has not hydrated', async () => {
    document.body.innerHTML = `
      <tp-yt-app-drawer id="guide"></tp-yt-app-drawer>
      <ytd-mini-guide-renderer rail><div id="items">
        <ytd-mini-guide-entry-renderer><a id="endpoint" href="/feed/subscriptions"></a></ytd-mini-guide-entry-renderer>
      </div></ytd-mini-guide-renderer>`
    const nativeClicks = vi.fn((event: Event) => event.preventDefault())
    document
      .querySelector('ytd-mini-guide-entry-renderer a')!
      .addEventListener('click', nativeClicks)
    const assign = stubLocationHref()

    expect(await redirectToEndpoint('/feed/subscriptions')).toBe(true)

    expect(nativeClicks).toHaveBeenCalledOnce()
    expect(assign).not.toHaveBeenCalled()
  })
})

describe('createEndpoint clicks', () => {
  function click(init: MouseEventInit): MouseEvent {
    const endpoint = createEndpoint('/feed/channels', 'Collections', null, null, null)
    document.body.appendChild(endpoint)
    const event = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      ...init,
    })
    endpoint.dispatchEvent(event)
    return event
  }

  it('navigates in the page on a plain click', () => {
    mountApp('immediately')

    expect(click({}).defaultPrevented).toBe(true)
    expect(received).toHaveLength(1)
  })

  it.each([
    ['ctrl', { ctrlKey: true }],
    ['meta', { metaKey: true }],
    ['shift', { shiftKey: true }],
    ['alt', { altKey: true }],
    ['middle', { button: 1 }],
  ])('lets a %s click open like a native link', (_, init) => {
    mountApp('immediately')

    expect(click(init).defaultPrevented).toBe(false)
    expect(received).toHaveLength(0)
  })
})

describe('observeNavigation', () => {
  let controller: AbortController
  let events: NavigationEvent[]

  const dispatch = (type: string, detail?: unknown) =>
    window.dispatchEvent(new CustomEvent(type, { detail }))

  beforeEach(() => {
    controller = new AbortController()
    events = []
    history.replaceState({}, '', '/watch?v=a')
  })

  afterEach(() => controller.abort())

  const observe = () =>
    observeNavigation((event) => events.push(event), controller.signal)

  it('emits the current page right away', () => {
    observe()

    expect(events).toEqual([
      {
        url: 'https://www.youtube.com/watch?v=a',
        route: 'watch',
        isRefresh: false,
      },
    ])
  })

  it.each(['yt-navigate-finish', 'yt-page-data-updated'])(
    'emits the current page on %s',
    (type) => {
      observe()
      history.pushState({}, '', '/feed/subscriptions')

      dispatch(type)

      expect(events.at(-1)).toEqual({
        url: 'https://www.youtube.com/feed/subscriptions',
        route: 'subscriptions',
        isRefresh: false,
      })
    },
  )

  it('waits for yt-navigate-finish instead of answering popstate', () => {
    observe()
    history.pushState({}, '', '/watch?v=b')

    dispatch('popstate')

    expect(events).toHaveLength(1)
  })

  it('takes a channel from the page type when the URL is not a known path', () => {
    observe()
    history.pushState({}, '', '/PewDiePie')

    dispatch('yt-page-data-updated', { pageType: 'channel' })
    dispatch('yt-page-data-updated', { pageType: 'home' })

    expect(events.slice(1).map((event) => event.route)).toEqual([
      'channel',
      'other',
    ])
  })

  it('lets the URL win over the page type', () => {
    observe()

    dispatch('yt-navigate-finish', { pageType: 'channel' })

    expect(events.at(-1)!.route).toBe('watch')
  })

  it.each([
    ['no detail', undefined],
    ['a detail without page type', {}],
    ['a page type that is not a string', { pageType: 5 }],
  ])('falls back to the URL with %s', (_title, detail) => {
    observe()
    history.pushState({}, '', '/PewDiePie')

    dispatch('yt-navigate-finish', detail)

    expect(events.at(-1)!.route).toBe('other')
  })

  it('survives a detail the content script cannot read', () => {
    observe()
    history.pushState({}, '', '/PewDiePie')
    const event = new Event('yt-navigate-finish')
    Object.defineProperty(event, 'detail', {
      get() {
        throw new Error('Permission denied to access property "pageType"')
      },
    })

    window.dispatchEvent(event)

    expect(events.at(-1)!.route).toBe('other')
  })

  it('emits a refresh of the current page on notifyRouteRefresh', async () => {
    observe()

    notifyRouteRefresh()
    await flushRouteRefreshes()

    expect(events.at(-1)).toEqual({
      url: 'https://www.youtube.com/watch?v=a',
      route: 'watch',
      isRefresh: true,
    })
  })

  it('emits one refresh for refreshes requested together', async () => {
    observe()

    notifyRouteRefresh()
    notifyRouteRefresh()
    await flushRouteRefreshes()

    expect(events.filter((event) => event.isRefresh)).toHaveLength(1)
  })

  it('stops listening when stopped, without the outer signal aborting', async () => {
    const stop = observe()
    stop()

    dispatch('yt-navigate-finish')
    notifyRouteRefresh()
    await flushRouteRefreshes()

    expect(events).toHaveLength(1)
  })

  it('stops listening when the outer signal aborts', () => {
    observe()
    controller.abort()

    dispatch('yt-navigate-finish')

    expect(events).toHaveLength(1)
  })
})
