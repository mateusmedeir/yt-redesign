import { queryOwnAll } from '../../utils/dom'
import { pageState, triggerObserver } from '../../utils/page-state'
import { navigateViaYouTube } from '../../youtube/navigation'
import { PROBE, q, qAll } from '../../youtube/selectors'

export function isPlainLeftClick(event: Event): boolean {
  return (
    event instanceof MouseEvent &&
    event.button === 0 &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

function pageKey(url: string): string {
  const { pathname, searchParams } = new URL(url, location.origin)
  const path = pathname.replace(/\/+$/, '') || '/'
  return path === '/playlist' ? `${path}?list=${searchParams.get('list')}` : path
}

function isCurrentPage(endpoint: HTMLAnchorElement): boolean {
  if (!pageState.url) return false
  if (pageKey(endpoint.href) !== pageKey(pageState.url)) return false
  if (pageKey(endpoint.href) !== '/feed/subscriptions') return true

  const collection = endpoint.getAttribute('collection')
  return collection
    ? collection === pageState.lastSelectedCollection
    : !pageState.lastSelectedCollection
}

export function updateEndpointsState(): void {
  queryOwnAll('ytr-endpoint').forEach((endpoint) => {
    if (!(endpoint instanceof HTMLAnchorElement)) return
    endpoint.classList.toggle('ytr-endpoint--active', isCurrentPage(endpoint))
  })
}

function findLinkIn(
  rootKey: 'aside.drawer' | 'aside.miniGuide',
  linkKey: 'aside.entryLink' | 'aside.miniGuideEntryLink',
  href: string,
): HTMLElement | undefined {
  const root = q(rootKey, document, PROBE)
  if (!root) return undefined
  return qAll<HTMLElement>(linkKey, root, PROBE).find(
    (link) => link.getAttribute('href') === href,
  )
}

function findNativeLink(href: string): HTMLElement | undefined {
  return (
    findLinkIn('aside.drawer', 'aside.entryLink', href) ??
    findLinkIn('aside.miniGuide', 'aside.miniGuideEntryLink', href)
  )
}

export async function redirectToEndpoint(href: string): Promise<boolean> {
  const stayedSinglePage =
    clickNativeLink(href) || (await navigateViaYouTube(href))
  if (stayedSinglePage) {
    pageState.url = null
    triggerObserver()
  } else {
    window.location.href = href
  }
  updateEndpointsState()
  return stayedSinglePage
}

function clickNativeLink(href: string): boolean {
  const target = findNativeLink(href)
  target?.click()
  return !!target
}

export function fillEndpoint(
  endpoint: HTMLElement,
  title: string,
  icon: string | null,
  iconActive: string | null,
): void {
  endpoint.classList.add('ytr-endpoint')

  const appendIcon = (src: string, className: string) => {
    const image = document.createElement('img')
    image.src = src
    image.alt = ''
    image.classList.add(className)
    endpoint.appendChild(image)
  }

  if (icon) {
    if (iconActive) appendIcon(iconActive, 'ytr-endpoint__a-icon')
    appendIcon(icon, 'ytr-endpoint__icon')
  }

  const endpointText = document.createElement('p')
  endpointText.classList.add('ytr-endpoint__text')
  endpointText.textContent = title
  endpoint.appendChild(endpointText)
}

export function createEndpoint(
  href: string,
  title: string,
  icon: string | null,
  iconActive: string | null,
  onClick: (() => void | Promise<void>) | null,
  isCollection = false,
  signal?: AbortSignal,
): HTMLAnchorElement {
  const endpoint = document.createElement('a')
  endpoint.href = href

  if (isCollection) {
    endpoint.setAttribute('collection', title)
  }

  fillEndpoint(endpoint, title, icon, iconActive)

  endpoint.addEventListener(
    'click',
    (event) => {
      if (!isPlainLeftClick(event)) return
      event.preventDefault()
      const pending = onClick?.()
      if (pending) void pending.then(() => void redirectToEndpoint(href))
      else void redirectToEndpoint(href)
    },
    { signal },
  )

  return endpoint
}
