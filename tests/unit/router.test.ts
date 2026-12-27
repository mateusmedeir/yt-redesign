import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startRouter } from '../../src/entrypoints/youtube.content/router'
import type { Feature } from '../../src/features/types'
import { pageState } from '../../src/utils/page-state'
import { notifyRouteRefresh } from '../../src/youtube/navigation'
import type { PageRoute } from '../../src/youtube/routes'
import { $ } from '../page'
import {
  countRouteRefreshes,
  flushRouteRefreshes,
  visitPage,
} from '../navigation'
import { flushMutations } from '../wait'

const RESULTS = '<ytd-search></ytd-search>'
const WATCH = '<ytd-watch-flexy></ytd-watch-flexy>'
const SUBSCRIPTIONS = '<ytd-browse page-subtype="subscriptions"></ytd-browse>'
const COLLECTIONS =
  '<ytd-browse page-subtype="subscriptions-channels"></ytd-browse>'
const CHANNEL = '<ytd-browse page-subtype="channels"></ytd-browse>'
const HIDDEN_CHANNEL = '<ytd-browse page-subtype="channels" hidden></ytd-browse>'
const HOME = '<ytd-browse page-subtype="home"></ytd-browse>'

describe('router', () => {
  let controller: AbortController
  let stop: () => void
  let ready: { first: boolean }
  let mounts: string[]
  let signals: Record<string, AbortSignal[]>
  let globalMounts: number
  let globalNavigations: number
  let globalReady: boolean

  const pageFeature = (
    name: string,
    route: PageRoute,
    succeeds: () => boolean = () => true,
  ): Feature => ({
    name,
    routes: [route],
    mount: (context) => {
      mounts.push(`${name}:${context.route}`)
      ;(signals[name] ??= []).push(context.signal)
      return succeeds()
    },
  })

  const features = (): Feature[] => [
    {
      name: 'everywhere',
      routes: 'all',
      mount: () => {
        globalMounts++
        return globalReady
      },
      onNavigate: () => {
        globalNavigations++
      },
    },
    pageFeature('results', 'results'),
    pageFeature('first', 'watch', () => ready.first),
    pageFeature('second', 'watch'),
    pageFeature('subscriptions', 'subscriptions'),
    pageFeature('collections', 'collections'),
    pageFeature('channel', 'channel'),
  ]

  const render = (html: string) => {
    $('#page-manager').innerHTML = html
  }

  const renderLater = async (html: string) => {
    render(html)
    await flushMutations()
  }

  const navigate = (
    path: string,
    detail?: unknown,
    type = 'yt-navigate-finish',
  ) => {
    visitPage(path)
    window.dispatchEvent(new CustomEvent(type, { detail }))
  }

  const start = (path = '/') => {
    visitPage(path)
    stop = startRouter(features(), controller.signal)
  }

  beforeEach(() => {
    mounts = []
    signals = {}
    globalMounts = 0
    globalNavigations = 0
    globalReady = true
    ready = { first: true }
    document.body.innerHTML =
      '<ytd-app><div id="page-manager"></div></ytd-app>'
    controller = new AbortController()
    stop = () => {}
  })

  afterEach(() => {
    stop()
    controller.abort()
  })

  describe('mounting a route', () => {
    it.each([
      ['/results?search_query=a', RESULTS, ['results:results']],
      ['/watch?v=a', WATCH, ['first:watch', 'second:watch']],
      ['/feed/subscriptions', SUBSCRIPTIONS, ['subscriptions:subscriptions']],
      ['/feed/channels', COLLECTIONS, ['collections:collections']],
      ['/@YouTube/videos', CHANNEL, ['channel:channel']],
      ['/channel/UCx', CHANNEL, ['channel:channel']],
    ])('mounts the features of %s on a cold load', (path, html, expected) => {
      render(html)

      start(path)

      expect(mounts).toEqual(expected)
    })

    it('mounts on yt-navigate-finish once the page is there', () => {
      start('/')
      render(WATCH)

      navigate('/watch?v=a')

      expect(mounts).toEqual(['first:watch', 'second:watch'])
    })

    it('waits for the page element before mounting', async () => {
      start('/watch?v=a')
      expect(mounts).toEqual([])

      await renderLater(WATCH)

      expect(mounts).toEqual(['first:watch', 'second:watch'])
    })

    it('ignores the pages YouTube keeps from other routes', async () => {
      render(RESULTS + SUBSCRIPTIONS)
      start('/watch?v=a')

      await renderLater(RESULTS + SUBSCRIPTIONS + HOME)

      expect(mounts).toEqual([])
    })

    it('reads the path and never the query string', () => {
      render(WATCH + RESULTS)

      start('/results?search_query=youtube.com/watch')

      expect(mounts).toEqual(['results:results'])
    })

    it('retries only the failing features until all of them succeed', async () => {
      ready.first = false
      render(WATCH)
      start('/watch?v=b')
      expect(mounts).toEqual(['first:watch', 'second:watch'])

      mounts = []
      ready.first = true
      $('ytd-watch-flexy').append(document.createElement('div'))
      await flushMutations()

      expect(mounts).toEqual(['first:watch'])

      mounts = []
      $('ytd-watch-flexy').append(document.createElement('div'))
      await flushMutations()

      expect(mounts).toEqual([])
    })

    it('does not watch the whole page for a lazy inner subtree', async () => {
      ready.first = false
      render(WATCH)
      start('/watch?v=b')
      mounts = []

      await renderLater(WATCH + '<div></div>')
      document.body.append(document.createElement('div'))
      await flushMutations()

      expect(mounts).toEqual([])
    })

    it('hands each feature the signal of the route', () => {
      render(WATCH)
      start('/watch?v=a')

      expect(signals['first']).toHaveLength(1)
      expect(signals['first']![0]!.aborted).toBe(false)
    })
  })

  describe('leaving a route', () => {
    it.each([
      ['another video', '/watch?v=a', WATCH, '/watch?v=b', ['first', 'second']],
      [
        'another search',
        '/results?sp=a',
        RESULTS,
        '/results?sp=b',
        ['results'],
      ],
    ])('aborts and mounts again for %s', (_title, from, html, to, names) => {
      render(html)
      start(from)
      const previous = names.map((name) => signals[name]![0]!)
      mounts = []

      navigate(to)

      expect(previous.map((signal) => signal.aborted)).toEqual(
        names.map(() => true),
      )
      expect(mounts).toHaveLength(names.length)
    })

    it('aborts the route when YouTube goes to a page without features', () => {
      render(WATCH)
      start('/watch?v=a')
      mounts = []

      navigate('/')

      expect(signals['first']![0]!.aborted).toBe(true)
      expect(mounts).toEqual([])
    })

    it('mounts again after coming back', () => {
      render(WATCH)
      start('/watch?v=a')
      navigate('/')
      mounts = []

      navigate('/watch?v=a')

      expect(mounts).toEqual(['first:watch', 'second:watch'])
      expect(signals['first']![1]!.aborted).toBe(false)
    })

    it('cancels the pending wait of the page it left', async () => {
      start('/@A')
      navigate('/watch?v=a')

      await renderLater(CHANNEL)
      expect(mounts).toEqual([])

      await renderLater(CHANNEL + WATCH)
      expect(mounts).toEqual(['first:watch', 'second:watch'])
    })

    it('cancels a wait between two channels', async () => {
      start('/@A')
      navigate('/@B')

      await renderLater(CHANNEL)

      expect(mounts).toEqual(['channel:channel'])
    })
  })

  describe('one navigation, several events', () => {
    it('mounts once when finish and page data arrive for the same URL', () => {
      render(WATCH)
      start('/watch?v=a')

      navigate('/watch?v=a')
      navigate('/watch?v=a', { pageType: 'watch' }, 'yt-page-data-updated')

      expect(mounts).toEqual(['first:watch', 'second:watch'])
    })

    it('routes the same URL again on notifyRouteRefresh', async () => {
      render(RESULTS)
      start('/results?search_query=a')
      const previous = signals['results']![0]!
      mounts = []

      notifyRouteRefresh()
      await flushRouteRefreshes()

      expect(previous.aborted).toBe(true)
      expect(mounts).toEqual(['results:results'])
    })

    it('stops answering notifyRouteRefresh once stopped', async () => {
      render(RESULTS)
      start('/results?search_query=a')
      stop()
      mounts = []

      notifyRouteRefresh()
      await flushRouteRefreshes()

      expect(mounts).toEqual([])
    })
  })

  describe('channels under an unknown path', () => {
    const unhideChannel = async () => {
      $('ytd-browse[page-subtype="channels"]').removeAttribute('hidden')
      await flushMutations()
    }

    it('mounts the channel when YouTube says the page is one', async () => {
      render(HOME + HIDDEN_CHANNEL)
      start('/')

      navigate('/PewDiePie', { pageType: 'channel' })
      expect(mounts).toEqual([])
      await unhideChannel()

      expect(mounts).toEqual(['channel:channel'])
    })

    it('upgrades the same URL once the page data says channel, and mounts it once', async () => {
      render(HOME + HIDDEN_CHANNEL)
      start('/')
      navigate('/PewDiePie', { pageType: 'browse' })

      navigate('/PewDiePie', { pageType: 'channel' }, 'yt-page-data-updated')
      await unhideChannel()

      expect(mounts).toEqual(['channel:channel'])
    })

    it('mounts the channel once its page shows up, with no page type', async () => {
      render(HOME)
      start('/')
      navigate('/PewDiePie', { pageType: 'browse' })
      expect(mounts).toEqual([])

      await renderLater(HOME + CHANNEL)

      expect(mounts).toEqual(['channel:channel'])
    })

    it('mounts the channel when YouTube unhides its page', async () => {
      render(HOME + HIDDEN_CHANNEL)
      start('/')
      navigate('/PewDiePie')
      expect(mounts).toEqual([])

      await unhideChannel()

      expect(mounts).toEqual(['channel:channel'])
    })

    it('mounts the channel when YouTube unhides it long after the navigation finished', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
      try {
        render(HOME + HIDDEN_CHANNEL)
        start('/@YouTube')
        await vi.advanceTimersByTimeAsync(2500)
        expect(mounts).toEqual([])

        await unhideChannel()

        expect(mounts).toEqual(['channel:channel'])
      } finally {
        vi.useRealTimers()
      }
    })

    it('does not take the channel page still shown while leaving a channel', async () => {
      render(HOME + CHANNEL)
      start('/@YouTube')
      mounts = []
      const channelSignal = signals['channel']![0]!

      navigate('/')

      expect(mounts).toEqual([])
      expect(channelSignal.aborted).toBe(true)

      $('ytd-browse[page-subtype="channels"]').setAttribute('hidden', '')
      await flushMutations()
      expect(mounts).toEqual([])
    })

    describe('leaving a channel page that YouTube still shows', () => {
      const HIDDEN_HOME = '<ytd-browse page-subtype="home" hidden></ytd-browse>'
      const channelPage = () => $('ytd-browse[page-subtype="channels"]')
      const homePage = () => $('ytd-browse[page-subtype="home"]')

      it('does not take it when Home is shown before it is hidden', async () => {
        render(HIDDEN_HOME + CHANNEL)
        start('/@YouTube')
        mounts = []

        navigate('/')
        homePage().removeAttribute('hidden')
        await flushMutations()
        channelPage().setAttribute('hidden', '')
        await flushMutations()

        expect(mounts).toEqual([])
      })

      it('does not take it when it is hidden before Home is shown', async () => {
        render(HIDDEN_HOME + CHANNEL)
        start('/@YouTube')
        mounts = []

        navigate('/')
        channelPage().setAttribute('hidden', '')
        await flushMutations()
        homePage().removeAttribute('hidden')
        await flushMutations()

        expect(mounts).toEqual([])
      })

      it('takes the page of another channel created next to it', async () => {
        render(CHANNEL)
        start('/@A')
        mounts = []

        navigate('/mkbhd')
        expect(mounts).toEqual([])
        await renderLater(CHANNEL + CHANNEL)

        expect(mounts).toEqual(['channel:channel'])
      })

      it('does not wait for a channel page that was hidden before Home appeared', async () => {
        render(CHANNEL)
        start('/@A')
        mounts = []

        navigate('/')
        channelPage().setAttribute('hidden', '')
        await flushMutations()
        $('#page-manager').insertAdjacentHTML('beforeend', HIDDEN_HOME)
        await flushMutations()
        homePage().removeAttribute('hidden')
        await flushMutations()
        channelPage().removeAttribute('hidden')
        await flushMutations()

        expect(mounts).toEqual([])
      })

      it('takes the same page when YouTube hides it and shows it again for another channel', async () => {
        render(HIDDEN_HOME + CHANNEL)
        start('/@A')
        mounts = []

        navigate('/mkbhd')
        channelPage().setAttribute('hidden', '')
        await flushMutations()
        expect(mounts).toEqual([])
        channelPage().removeAttribute('hidden')
        await flushMutations()

        expect(mounts).toEqual(['channel:channel'])
      })

      it('takes the same page once it is the only one shown', async () => {
        render(HIDDEN_HOME + CHANNEL)
        start('/@A')
        mounts = []

        navigate('/mkbhd')
        expect(mounts).toEqual([])
        const spare = document.createElement('div')
        spare.setAttribute('hidden', '')
        $('#page-manager').append(spare)
        await flushMutations()

        expect(mounts).toEqual(['channel:channel'])
      })

      it('mounts a refreshed channel under an unknown path at once', async () => {
        render(HIDDEN_HOME + CHANNEL)
        start('/')
        navigate('/mkbhd', { pageType: 'channel' })
        mounts = []

        notifyRouteRefresh()
        await flushRouteRefreshes()

        expect(mounts).toEqual(['channel:channel'])
      })
    })

    it.each([
      ['going from one channel to another', ['/@A', '/@B']],
      ['going back and forward between channels', ['/@A', '/@B', '/@A', '/@B']],
    ])('mounts the channel again when %s', (_title, paths) => {
      render(CHANNEL)
      start(paths[0]!)

      paths.slice(1).forEach((path) => navigate(path))

      expect(mounts).toEqual(paths.map(() => 'channel:channel'))
      expect(signals['channel']!.slice(0, -1).every((s) => s.aborted)).toBe(true)
      expect(signals['channel']!.at(-1)!.aborted).toBe(false)
    })

    it('stops waiting for a channel once the user leaves', async () => {
      render(HOME + HIDDEN_CHANNEL + WATCH)
      start('/')
      navigate('/PewDiePie')
      navigate('/watch?v=a')
      mounts = []

      await unhideChannel()

      expect(mounts).toEqual([])
    })
  })

  describe('global features', () => {
    it('mounts them on the cold load and again on every navigation', () => {
      render(WATCH)
      start('/watch?v=a')
      expect(globalMounts).toBe(1)

      navigate('/')
      navigate('/watch?v=b')

      expect(globalMounts).toBe(3)
      expect(globalNavigations).toBe(3)
    })

    it('keeps trying inside the app until they are ready, then stops', async () => {
      globalReady = false
      start('/')
      expect(globalMounts).toBe(1)

      globalReady = true
      $('ytd-app').append(document.createElement('div'))
      await flushMutations()
      expect(globalMounts).toBe(2)

      $('ytd-app').append(document.createElement('div'))
      await flushMutations()
      expect(globalMounts).toBe(2)
    })

    it.each(['#content', '#masthead-container'])(
      'retries when YouTube adds an anchor under %s',
      async (container) => {
        document.body.innerHTML =
          '<ytd-app><div id="content"><div id="masthead-container"></div><div id="page-manager"></div></div></ytd-app>'
        globalReady = false
        start('/')

        globalReady = true
        $(container).append(document.createElement('div'))
        await flushMutations()

        expect(globalMounts).toBe(2)
      },
    )

    it('does not retry on changes deep inside the app or the page', async () => {
      document.body.innerHTML =
        '<ytd-app><div id="content"><div id="masthead-container"></div><div id="page-manager"><div id="deep"></div></div></div></ytd-app>'
      globalReady = false
      start('/')

      $('#deep').append(document.createElement('div'))
      await flushMutations()
      expect(globalMounts).toBe(1)

      $('#masthead-container').append(document.createElement('div'))
      await flushMutations()
      expect(globalMounts).toBe(2)
    })

    it('watches #content once it appears after the app', async () => {
      document.body.innerHTML = '<ytd-app></ytd-app>'
      globalReady = false
      start('/')

      $('ytd-app').insertAdjacentHTML('beforeend', '<div id="content"></div>')
      await flushMutations()
      expect(globalMounts).toBe(2)

      $('#content').append(document.createElement('div'))
      await flushMutations()
      expect(globalMounts).toBe(3)
    })

    it('tries again on the next navigation when the app is not there yet', () => {
      document.body.innerHTML = ''
      globalReady = false
      start('/')
      expect(globalMounts).toBe(1)

      navigate('/watch?v=a')

      expect(globalMounts).toBe(2)
    })

    it('gives them the signal of the router, not the one of a route', () => {
      let received: AbortSignal | undefined
      document.body.innerHTML =
        '<ytd-app><div id="page-manager">' + WATCH + '</div></ytd-app>'
      visitPage('/watch?v=a')
      stop = startRouter(
        [
          {
            name: 'global',
            routes: 'all',
            mount: ({ signal }) => {
              received = signal
              return true
            },
          },
        ],
        controller.signal,
      )

      navigate('/')

      expect(received!.aborted).toBe(false)
    })
  })

  describe('page state', () => {
    it('clears the selected collection once a page is handled', () => {
      pageState.selectedCollection = 'Gaming'
      render(WATCH)

      start('/watch?v=c')

      expect(pageState.selectedCollection).toBeNull()
    })

    it('clears it on a page without features', () => {
      pageState.selectedCollection = 'Gaming'

      start('/')

      expect(pageState.selectedCollection).toBeNull()
    })

    it.each([
      ['/', 'Gaming', HOME],
      ['/watch?v=a', 'Gaming', WATCH],
      ['/feed/subscriptions', null, SUBSCRIPTIONS],
    ])(
      'on a refresh of %s the selected collection becomes %s',
      async (path, expected, html) => {
        render(html)
        start(path)
        pageState.selectedCollection = 'Gaming'

        notifyRouteRefresh()
        await flushRouteRefreshes()

        expect(pageState.selectedCollection).toBe(expected)
      },
    )

    it.each([
      ['the page element is missing', '', true],
      ['a feature is not ready', WATCH, false],
    ])('keeps it while %s', (_title, html, succeeds) => {
      ready.first = succeeds
      pageState.selectedCollection = 'Gaming'
      render(html)

      start('/watch?v=d')

      expect(pageState.selectedCollection).toBe('Gaming')
    })
  })

  describe('a #page-manager that YouTube adds late', () => {
    it.each([
      ['/watch?v=a', WATCH, ['first:watch', 'second:watch']],
      ['/@YouTube', CHANNEL, ['channel:channel']],
      ['/mkbhd', CHANNEL, ['channel:channel']],
    ])('mounts the page of %s once it shows up inside', async (path, html, expected) => {
      document.body.innerHTML = '<ytd-app><div id="content"></div></ytd-app>'
      start(path)

      $('#content').insertAdjacentHTML('beforeend', '<div id="page-manager"></div>')
      await flushMutations()
      expect(mounts).toEqual([])

      render(html)
      await flushMutations()

      expect(mounts).toEqual(expected)
    })
  })

  it('stops watching the anchors once the late #page-manager is handed over', async () => {
    document.body.innerHTML = '<ytd-app><div id="content"></div></ytd-app>'
    start('/watch?v=a')
    $('#content').insertAdjacentHTML('beforeend', '<div id="page-manager"></div>')
    await flushMutations()
    render(WATCH)
    await flushMutations()
    const navigationsBefore = globalNavigations

    $('#content').append(document.createElement('div'))
    await flushMutations()

    expect(globalNavigations).toBe(navigationsBefore)
  })

  describe('observers', () => {
    it('never observes document.body, and body changes do not route', async () => {
      const observed: Node[] = []
      const observe = MutationObserver.prototype.observe
      vi.spyOn(MutationObserver.prototype, 'observe').mockImplementation(
        function (this: MutationObserver, target, options) {
          observed.push(target)
          return observe.call(this, target, options)
        },
      )
      globalReady = false
      start('/watch?v=a')
      navigate('/@A')
      const observedByTheRouter = [...observed]

      document.body.append(document.createElement('div'))
      await flushMutations()

      expect(observedByTheRouter.length).toBeGreaterThan(0)
      expect(observedByTheRouter).not.toContain(document.body)
      expect(observedByTheRouter).not.toContain(document.documentElement)
      expect(mounts).toEqual([])
    })

    it('tears everything down when stopped, without the outer signal', async () => {
      render(WATCH)
      start('/watch?v=a')
      const mounted = signals['first']![0]!
      mounts = []

      stop()
      navigate('/results?search_query=a')
      await renderLater(RESULTS)

      expect(mounted.aborted).toBe(true)
      expect(mounts).toEqual([])
      expect(controller.signal.aborted).toBe(false)
    })

    it('tears everything down when the outer signal aborts', () => {
      render(WATCH)
      start('/watch?v=a')
      const mounted = signals['first']![0]!

      controller.abort()

      expect(mounted.aborted).toBe(true)
    })

    it('stops waiting for a page when stopped', async () => {
      start('/watch?v=a')

      stop()
      await renderLater(WATCH)

      expect(mounts).toEqual([])
    })
  })

  it('refreshes count as route refreshes for others listening', async () => {
    start('/')
    const refreshes = countRouteRefreshes()

    notifyRouteRefresh()
    await flushRouteRefreshes()

    expect(refreshes()).toBe(1)
  })

  it('logs a repeated feature error through logger.warn only once', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const boom = new Error('boom')
    visitPage('/')
    stop = startRouter(
      [
        {
          name: 'broken',
          routes: 'all',
          mount: () => {
            throw boom
          },
        },
      ],
      controller.signal,
    )

    navigate('/watch?v=a')
    navigate('/watch?v=b')

    expect(warnSpy.mock.calls).toEqual([['[YTR]', 'router', boom]])
  })
})
