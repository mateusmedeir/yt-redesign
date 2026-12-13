/**
 * MutationObserver router kept as it was before the migration.
 * TODO(phase-3): replace with YouTube's navigation events and abort the
 * feature signal on every navigation.
 */
import { updateEndpointsState } from '../../features/sidebar/endpoint'
import type { Feature, PageRoute } from '../../features/types'
import { logger } from '../../utils/logger'
import { pageState } from '../../utils/page-state'
import { PROBE, q, type SelectorKey } from '../../youtube/selectors'

// In priority order: the first route whose element exists and whose path is in
// the URL handles the page.
export const PAGE_ROUTES: readonly {
  route: PageRoute
  path: string
  element: SelectorKey
}[] = [
  { route: 'results', path: 'youtube.com/results', element: 'router.resultsPage' },
  { route: 'watch', path: 'youtube.com/watch', element: 'player.watchPage' },
  {
    route: 'subscriptions',
    path: 'youtube.com/feed/subscriptions',
    element: 'router.subscriptionsPage',
  },
  {
    route: 'collections',
    path: 'youtube.com/feed/channels',
    element: 'router.collectionsPage',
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

    const current = matched.find((page) => page.found && url.includes(page.path))

    if (current) {
      // Every feature of the route mounts, even after one of them fails.
      const results = featuresFor(current.route).map((feature) =>
        feature.mount({ signal, route: current.route }),
      )

      if (results.every(Boolean)) onPageHandled()
      else pageState.url = oldUrl
    } else if (!PAGE_ROUTES.some((page) => url.includes(page.path))) {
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

  return () => observer.disconnect()
}
