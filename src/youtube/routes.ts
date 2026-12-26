const CHANNEL_PATH = /^\/(@|channel\/|c\/|user\/)[^/]/

export function isChannelPath(pathname: string): boolean {
  return CHANNEL_PATH.test(pathname)
}
