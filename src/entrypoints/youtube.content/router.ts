import type { Feature } from '../../features/types'
import { logger } from '../../utils/logger'
import { observeUntil } from '../../utils/observe'
import { pageState } from '../../utils/page-state'
import { createScope, type Scope } from '../../utils/scope'
import { type NavigationEvent, observeNavigation } from '../../youtube/navigation'
import type { PageRoute, Route } from '../../youtube/routes'
import { PROBE, q, qAll, type SelectorKey } from '../../youtube/selectors'

const PAGE_CONTAINERS: Readonly<Record<PageRoute, SelectorKey>> = {
  results: 'router.resultsPage',
  watch: 'player.watchPage',
  subscriptions: 'router.subscriptionsPage',
  collections: 'router.collectionsPage',
  channel: 'channel.browse',
}

const PAGE_ATTRIBUTES = ['hidden', 'page-subtype']

function observePageManager(observer: MutationObserver, pageManager: Element) {
  const observeChild = (child: Element) =>
    observer.observe(child, {
      attributes: true,
      attributeFilter: PAGE_ATTRIBUTES,
    })

  observer.observe(pageManager, { childList: true })
  Array.from(pageManager.children).forEach(observeChild)
  return (records: readonly MutationRecord[]) =>
    records.forEach((record) =>
      record.addedNodes.forEach(
        (node) => node instanceof Element && observeChild(node),
      ),
    )
}

function retryOnAppAnchors(attempt: () => boolean, signal: AbortSignal): void {
  if (attempt()) return

  const app = q('player.app', document, PROBE)
  if (!app) {
    if (document.readyState === 'loading') {
      document.addEventListener(
        'DOMContentLoaded',
        () => retryOnAppAnchors(attempt, signal),
        { once: true, signal },
      )
    }
    return
  }

  let watcher: MutationObserver
  const watchContainers = () =>
    [
      app,
      q('router.appContent', app, PROBE),
      q('router.mastheadContainer', app, PROBE),
    ].forEach((container) => container && watcher.observe(container, { childList: true }))

  observeUntil(
    (observer) => {
      watcher = observer
      watchContainers()
    },
    () => {
      if (attempt()) return true
      watchContainers()
      return false
    },
    signal,
  )
}

function retryOnPageChanges(attempt: () => boolean, signal: AbortSignal): void {
  const pageManager = q('router.pageManager', document, PROBE)
  if (!pageManager) {
    retryOnAppAnchors(() => {
      if (!q('router.pageManager', document, PROBE)) return false
      retryOnPageChanges(attempt, signal)
      return true
    }, signal)
    return
  }
  if (attempt()) return

  let observeAdded: ReturnType<typeof observePageManager>
  observeUntil(
    (observer) => {
      observeAdded = observePageManager(observer, pageManager)
    },
    (records) => {
      observeAdded(records)
      return attempt()
    },
    signal,
  )
}

export function startRouter(
  features: readonly Feature[],
  signal: AbortSignal,
): () => void {
  const scope = createScope(signal)
  const globalFeatures = features.filter((feature) => feature.routes === 'all')
  const featuresFor = (route: PageRoute) =>
    features.filter(
      (feature) => feature.routes !== 'all' && feature.routes.includes(route),
    )

  const warnedErrors = new Set<string>()
  function warnOncePerError(error: unknown): void {
    const key = String(error)
    if (warnedErrors.has(key)) return
    warnedErrors.add(key)
    logger.warn('router', error)
  }

  function mountSafely(
    feature: Feature,
    mountSignal: AbortSignal,
    route: Route,
  ): boolean {
    try {
      return feature.mount({ signal: mountSignal, route })
    } catch (error) {
      warnOncePerError(error)
      return true
    }
  }

  let pendingGlobals = globalFeatures
  function mountGlobals(): boolean {
    pendingGlobals = pendingGlobals.filter(
      (feature) => !mountSafely(feature, scope.signal, 'other'),
    )
    return pendingGlobals.length === 0
  }

  function remountGlobals(): void {
    pendingGlobals = globalFeatures
    mountGlobals()
  }

  function handlePage(clearsSelectedCollection: boolean): void {
    if (clearsSelectedCollection) pageState.selectedCollection = null
    globalFeatures.forEach((feature) => {
      try {
        feature.onNavigate?.()
      } catch (error) {
        warnOncePerError(error)
      }
    })
  }

  function mountRoute(
    route: PageRoute,
    routeScope: Scope,
    clearsSelection: boolean,
  ): void {
    let pending = featuresFor(route)
    const mountPending = (): boolean => {
      pending = pending.filter(
        (feature) => !mountSafely(feature, routeScope.signal, route),
      )
      if (pending.length > 0) return false
      handlePage(clearsSelection)
      return true
    }

    retryOnPageChanges(() => {
      const pageManager = q('router.pageManager', document, PROBE)
      const container =
        pageManager && q(PAGE_CONTAINERS[route], pageManager, PROBE)
      if (!container) return false
      if (route === 'channel') mountedChannelPage = container
      if (mountPending()) return true

      observeUntil(
        (observer) =>
          observer.observe(container, { childList: true, subtree: true }),
        mountPending,
        routeScope.signal,
      )
      return true
    }, routeScope.signal)
  }

  let activeUrl: string | null = null
  let activeRoute: Route | null = null
  let routeScope: Scope | null = null
  let clearsSelectedCollection = true
  let mountedChannelPage: Element | null = null

  function promoteToChannel(currentScope: Scope): void {
    activeRoute = 'channel'
    mountRoute('channel', currentScope, clearsSelectedCollection)
  }

  function findShownChannelPage(
    pageManager: Element,
    stalePage: Element | null,
    allowsStalePage: boolean,
  ): Element | undefined {
    const shown = qAll('channel.browse', pageManager, PROBE)
    const fresh = shown.find((page) => page !== stalePage)
    if (fresh || !stalePage || !allowsStalePage) return fresh

    const isOnlyPageShown = Array.from(pageManager.children).every(
      (page) => page === stalePage || page.hasAttribute('hidden'),
    )
    return isOnlyPageShown ? stalePage : undefined
  }

  function watchForChannel(
    currentScope: Scope,
    leftChannelPage: Element | null,
  ): void {
    let stalePage = leftChannelPage
    let isFirstCheck = true
    retryOnPageChanges(() => {
      const allowsStalePage = !isFirstCheck
      isFirstCheck = false
      if (routeScope !== currentScope || activeRoute !== 'other') return true
      const pageManager = q('router.pageManager', document, PROBE)
      if (!pageManager) return false
      if (stalePage && (!stalePage.isConnected || stalePage.hasAttribute('hidden'))) {
        stalePage = null
      }
      if (!findShownChannelPage(pageManager, stalePage, allowsStalePage)) {
        return false
      }
      promoteToChannel(currentScope)
      return true
    }, currentScope.signal)
  }

  let isFirstEvent = true
  function handleNavigation(event: NavigationEvent): void {
    if (!isFirstEvent) remountGlobals()
    isFirstEvent = false

    if (!event.isRefresh && event.url === activeUrl) {
      if (activeRoute === 'other' && event.route === 'channel' && routeScope) {
        promoteToChannel(routeScope)
      }
      return
    }

    const leftChannelPage =
      activeRoute === 'channel' && !event.isRefresh ? mountedChannelPage : null
    routeScope?.dispose()
    const currentScope = createScope(scope.signal)
    routeScope = currentScope
    activeUrl = event.url
    activeRoute = event.route
    clearsSelectedCollection = !event.isRefresh || event.route === 'subscriptions'

    if (event.route === 'other') {
      handlePage(clearsSelectedCollection)
      watchForChannel(currentScope, leftChannelPage)
    } else {
      mountRoute(event.route, currentScope, clearsSelectedCollection)
    }
  }

  retryOnAppAnchors(mountGlobals, scope.signal)
  observeNavigation((event) => {
    try {
      handleNavigation(event)
    } catch (error) {
      warnOncePerError(error)
    }
  }, scope.signal)

  return scope.dispose
}
