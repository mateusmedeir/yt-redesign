import type { Route } from './routes'
import { logger } from '../utils/logger'
import { createScope } from '../utils/scope'
import { resolveRouteFromPageType, resolveRouteFromUrl } from './routes'
import { PROBE, q } from './selectors'

const BROWSE_IDS: Readonly<Record<string, string>> = {
  '/feed/channels': 'FEchannels',
  '/feed/subscriptions': 'FEsubscriptions',
}

const START_CONFIRMATION_MS = 500

type CloneInto = <T>(value: T, scope: Window) => T

function shareWithPage<T>(payload: T): T {
  const cloneInto = (globalThis as { cloneInto?: CloneInto }).cloneInto
  const page = document.defaultView
  return typeof cloneInto === 'function' && page
    ? cloneInto(payload, page)
    : payload
}

export async function navigateViaYouTube(href: string): Promise<boolean> {
  const app = q('player.app', document, PROBE)
  if (!Object.hasOwn(BROWSE_IDS, href) || !app) return false

  const detail = shareWithPage({
    endpoint: {
      commandMetadata: {
        webCommandMetadata: {
          url: href,
          webPageType: 'WEB_PAGE_TYPE_BROWSE',
          rootVe: 3611,
          apiUrl: '/youtubei/v1/browse',
        },
      },
      browseEndpoint: { browseId: BROWSE_IDS[href] },
    },
  })

  const listeners = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  let started = false
  const confirmation = new Promise<boolean>((resolve) => {
    const confirmStart = () => {
      started = true
      resolve(true)
    }
    window.addEventListener('yt-navigate-start', confirmStart, {
      signal: listeners.signal,
    })
    window.addEventListener('yt-navigate-finish', confirmStart, {
      signal: listeners.signal,
    })
    timer = setTimeout(() => resolve(false), START_CONFIRMATION_MS)
  })

  try {
    app.dispatchEvent(
      new CustomEvent('yt-navigate', { bubbles: true, composed: true, detail }),
    )
    return started || (await confirmation)
  } finally {
    clearTimeout(timer)
    listeners.abort()
  }
}

export interface NavigationEvent {
  readonly url: string
  readonly route: Route
  readonly isRefresh: boolean
}

const refreshListeners = new Set<() => void>()

let refreshQueued = false

export function notifyRouteRefresh(): void {
  if (refreshQueued) return
  refreshQueued = true
  queueMicrotask(() => {
    refreshQueued = false
    refreshListeners.forEach((listener) => listener())
  })
}

function readPageType(event: Event): string | undefined {
  try {
    const pageType = (event as CustomEvent<{ pageType?: unknown } | null>)
      .detail?.pageType
    return typeof pageType === 'string' ? pageType : undefined
  } catch (error) {
    logger.debug('navigation: unreadable detail', error)
    return undefined
  }
}

function describeCurrentPage(
  pageType?: string,
  isRefresh = false,
): NavigationEvent {
  const url = location.href
  const route = resolveRouteFromUrl(url)
  return {
    url,
    route:
      route === 'other' ? (resolveRouteFromPageType(pageType) ?? route) : route,
    isRefresh,
  }
}

export function observeNavigation(
  onNavigate: (event: NavigationEvent) => void,
  signal: AbortSignal,
): () => void {
  const scope = createScope(signal)
  const options = { signal: scope.signal }

  for (const type of ['yt-navigate-finish', 'yt-page-data-updated']) {
    window.addEventListener(
      type,
      (event) => onNavigate(describeCurrentPage(readPageType(event))),
      options,
    )
  }
  window.addEventListener('popstate', () => onNavigate(describeCurrentPage()), options)

  const refresh = () => onNavigate(describeCurrentPage(undefined, true))
  refreshListeners.add(refresh)
  scope.cleanups.push(() => refreshListeners.delete(refresh))

  onNavigate(describeCurrentPage())
  return scope.dispose
}
