import { describe, expect, it } from 'vitest'

import { isChannelPath, isWatchPage } from '../../src/youtube/routes'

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
