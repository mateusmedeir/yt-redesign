export type PageRoute =
  | 'results'
  | 'watch'
  | 'subscriptions'
  | 'collections'
  | 'channel'

export type Route = PageRoute | 'other'

const CHANNEL_PATH = /^\/(@|channel\/|c\/|user\/)[^/]/

export function isChannelPath(pathname: string): boolean {
  return CHANNEL_PATH.test(pathname)
}

export function isWatchPage(pathname: string = location.pathname): boolean {
  return pathname === '/watch'
}

export function resolveRouteFromUrl(url: string): Route {
  const { pathname } = new URL(url)
  if (pathname === '/results') return 'results'
  if (pathname === '/watch') return 'watch'
  if (pathname === '/feed/subscriptions') return 'subscriptions'
  if (pathname === '/feed/channels') return 'collections'
  return isChannelPath(pathname) ? 'channel' : 'other'
}

export function resolveRouteFromPageType(
  pageType: string | undefined,
): 'channel' | null {
  return pageType === 'channel' ? 'channel' : null
}
