/**
 * MutationObserver router kept as it was before the migration.
 * TODO(phase-3): replace with YouTube's navigation events and abort the
 * feature signal on every navigation.
 */
import { updateEndpointsState } from '../../features/sidebar/endpoint'
import type { Feature } from '../../features/types'
import { logger } from '../../utils/logger'
import { pageState } from '../../utils/page-state'
import { isChannelPath, type PageRoute } from '../../youtube/routes'
import { PROBE, q, type SelectorKey } from '../../youtube/selectors'

const SETTLE_AFTER_FINISH_MS = 1000

const inPath =
  (path: string) =>
  (url: string): boolean =>
    url.includes(path)

const isChannelUrl = (url: string): boolean =>
  isChannelPath(new URL(url).pathname)

// In priority order: the first route whose element exists and whose URL
// matches handles the page.
export const PAGE_ROUTES: readonly {
  route: PageRoute
  matchesUrl(url: string): boolean
  element: SelectorKey
  endsWithoutPage?: true
}[] = [
  { route: 'results', matchesUrl: inPath('youtube.com/results'), element: 'router.resultsPage' },
  { route: 'watch', matchesUrl: inPath('youtube.com/watch'), element: 'player.watchPage' },
  {
    route: 'subscriptions',
    matchesUrl: inPath('youtube.com/feed/subscriptions'),
    element: 'router.subscriptionsPage',
  },
  {
    route: 'collections',
    matchesUrl: inPath('youtube.com/feed/channels'),
    element: 'router.collectionsPage',
  },
  {
    route: 'channel',
    matchesUrl: isChannelUrl,
    element: 'channel.browse',
    endsWithoutPage: true,
  },
]

function onPageHandled(): void {
  updateEndpointsState()
  pageState.selectedCollection = null
}

export function startRouter(
  features: readonly Feature[],
  signal: AbortSignal,
): () => void {
  const globalFeatures = features.filter((feature) => feature.routes === 'all')
  const featuresFor = (route: PageRoute) =>
    features.filter(
      (feature) => feature.routes !== 'all' && feature.routes.includes(route),
    )

  let navigating = false
  let settledUrl: string | null = null
  let settleTimer: ReturnType<typeof setTimeout> | undefined

  const isSettled = (url: string, pageManager: Element): boolean =>
    settledUrl === url ||
    (!navigating && q('router.activePage', pageManager, PROBE) !== null)

  function handleNavigation(): void {
    if (location.href === pageState.url) return

    const pageManager = q('router.pageManager', document, PROBE)
    if (!pageManager) return

    const matched = PAGE_ROUTES.map((page) => ({
      ...page,
      found: q(page.element, pageManager, PROBE),
    }))

    const oldUrl = pageState.url
    const url = location.href
    pageState.url = url

    const current = matched.find((page) => page.found && page.matchesUrl(url))

    if (current) {
      // Every feature of the route mounts, even after one of them fails.
      const results = featuresFor(current.route).map((feature) =>
        feature.mount({ signal, route: current.route }),
      )

      if (results.every(Boolean)) onPageHandled()
      else pageState.url = oldUrl
    } else if (!PAGE_ROUTES.some((page) => page.matchesUrl(url))) {
      onPageHandled()
    } else if (
      PAGE_ROUTES.filter((page) => page.matchesUrl(url)).every(
        (page) => page.endsWithoutPage,
      ) &&
      isSettled(url, pageManager)
    ) {
      onPageHandled()
    } else {
      // A handled URL whose elements are not rendered yet: try again later.
      pageState.url = oldUrl
    }
  }

  const warnedErrors = new Set<string>()
  function warnOncePerError(error: unknown): void {
    const key = String(error)
    if (warnedErrors.has(key)) return
    warnedErrors.add(key)
    logger.warn('router', error)
  }

  const observer = new MutationObserver(() => {
    try {
      globalFeatures.forEach((feature) =>
        feature.mount({ signal, route: 'other' }),
      )
      handleNavigation()
    } catch (error) {
      warnOncePerError(error)
    }
  })

  observer.observe(document.body, { childList: true, subtree: true })

  const handleSafely = (): void => {
    try {
      handleNavigation()
    } catch (error) {
      warnOncePerError(error)
    }
  }

  window.addEventListener(
    'yt-navigate-start',
    () => {
      navigating = true
      settledUrl = null
      clearTimeout(settleTimer)
    },
    { signal },
  )
  window.addEventListener(
    'yt-navigate-finish',
    () => {
      const url = location.href
      clearTimeout(settleTimer)
      settleTimer = setTimeout(() => {
        settledUrl = url
        handleSafely()
      }, SETTLE_AFTER_FINISH_MS)
      handleSafely()
    },
    { signal },
  )
  signal.addEventListener('abort', () => clearTimeout(settleTimer), {
    once: true,
  })

  return () => observer.disconnect()
}
