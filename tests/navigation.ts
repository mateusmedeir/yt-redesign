import { onTestFinished } from 'vitest'

import { observeNavigation } from '../src/youtube/navigation'

export function countRouteRefreshes(): () => number {
  const controller = new AbortController()
  let refreshes = 0
  observeNavigation((event) => {
    if (event.isRefresh) refreshes++
  }, controller.signal)
  onTestFinished(() => controller.abort())
  return () => refreshes
}

export function visitPage(path: string): void {
  history.pushState({}, '', path)
}

export async function flushRouteRefreshes(): Promise<void> {
  await Promise.resolve()
}
