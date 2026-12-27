export type PageRoute =
  | 'results'
  | 'watch'
  | 'subscriptions'
  | 'collections'
  | 'channel'

const CHANNEL_PATH = /^\/(@|channel\/|c\/|user\/)[^/]/

export function isChannelPath(pathname: string): boolean {
  return CHANNEL_PATH.test(pathname)
}

export function isWatchPage(pathname: string = location.pathname): boolean {
  return pathname === '/watch'
}
