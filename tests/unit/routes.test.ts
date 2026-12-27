import { describe, expect, it } from 'vitest'

import { features } from '../../src/features/registry'
import {
  isChannelPath,
  type PageRoute,
  isWatchPage,
  resolveRouteFromPageType,
  resolveRouteFromUrl,
} from '../../src/youtube/routes'

describe('isWatchPage', () => {
  it('is true only for the watch path', () => {
    expect(isWatchPage('/watch')).toBe(true)
    expect(
      ['/', '/watch/', '/shorts/abc', '/@handle', '/feed/channels'].some(
        (pathname) => isWatchPage(pathname),
      ),
    ).toBe(false)
  })

  it('reads the current location when no path is given', () => {
    history.pushState(null, '', '/watch?v=abc')
    expect(isWatchPage()).toBe(true)

    history.pushState(null, '', '/feed/subscriptions')
    expect(isWatchPage()).toBe(false)
  })
})

describe('isChannelPath', () => {
  it.each([
    '/@handle',
    '/@handle/videos',
    '/channel/UCabc',
    '/channel/UCabc/about',
    '/c/name',
    '/c/name/featured',
    '/user/name',
    '/user/name/videos',
  ])('is true for %s', (pathname) => {
    expect(isChannelPath(pathname)).toBe(true)
  })

  it.each([
    '/',
    '/watch',
    '/results',
    '/feed/channels',
    '/feed/subscriptions',
    '/playlist',
    '/shorts/abc',
    '/account/@x',
    '/@',
    '/@/videos',
    '/channel/',
    '/c/',
    '/user/',
    '/channels',
  ])('is false for %s', (pathname) => {
    expect(isChannelPath(pathname)).toBe(false)
  })

  it('reads the path only, never the query string', () => {
    const { pathname } = new URL('https://www.youtube.com/watch?next=/@handle')

    expect(isChannelPath(pathname)).toBe(false)
    expect(
      isChannelPath(new URL('https://www.youtube.com/@handle?x=1').pathname),
    ).toBe(true)
  })
})

describe('resolveRouteFromUrl', () => {
  it.each([
    ['https://www.youtube.com/results?search_query=a', 'results'],
    ['https://www.youtube.com/watch?v=a', 'watch'],
    ['https://www.youtube.com/feed/subscriptions', 'subscriptions'],
    ['https://www.youtube.com/feed/channels', 'collections'],
    ['https://www.youtube.com/@YouTube/videos', 'channel'],
    ['https://www.youtube.com/channel/UCx', 'channel'],
    ['https://www.youtube.com/', 'other'],
    ['https://www.youtube.com/playlist?list=a', 'other'],
    ['https://www.youtube.com/PewDiePie', 'other'],
  ])('resolves %s to %s', (url, route) => {
    expect(resolveRouteFromUrl(url)).toBe(route)
  })

  it.each([
    'https://www.youtube.com/results?search_query=youtube.com/watch',
    'https://www.youtube.com/feed/channels?from=youtube.com/feed/subscriptions',
    'https://www.youtube.com/?next=/watch',
  ])('ignores what the query string contains: %s', (url) => {
    expect(resolveRouteFromUrl(url)).not.toBe('watch')
    expect(resolveRouteFromUrl(url)).not.toBe('subscriptions')
  })
})

describe('every page route', () => {
  const URLS: Record<PageRoute, string> = {
    results: 'https://www.youtube.com/results?search_query=a',
    watch: 'https://www.youtube.com/watch?v=a',
    subscriptions: 'https://www.youtube.com/feed/subscriptions',
    collections: 'https://www.youtube.com/feed/channels',
    channel: 'https://www.youtube.com/@YouTube',
  }

  it.each(Object.entries(URLS))('is resolved from a URL: %s', (route, url) => {
    expect(resolveRouteFromUrl(url)).toBe(route)
  })

  it('only has features on routes a URL resolves to', () => {
    const mounted = new Set(
      features.flatMap(({ routes }) => (routes === 'all' ? [] : routes)),
    )

    expect([...mounted].filter((route) => !(route in URLS))).toEqual([])
  })
})

describe('resolveRouteFromPageType', () => {
  it('knows only the channel page type', () => {
    expect(resolveRouteFromPageType('channel')).toBe('channel')
    expect(
      ['browse', 'home', 'watch', undefined].map(resolveRouteFromPageType),
    ).toEqual([null, null, null, null])
  })
})
