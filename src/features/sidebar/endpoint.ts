import { pageState } from '../../utils/page-state'
import { q, qAll } from '../../youtube/selectors'

/** Pathname without trailing slash, plus the parameters that name the page. */
function pageKey(url: string): string {
  const { pathname, searchParams } = new URL(url, location.origin)
  const path = pathname.replace(/\/+$/, '') || '/'
  // Every playlist shares one path: Watch later and Liked videos differ here.
  return path === '/playlist' ? `${path}?list=${searchParams.get('list')}` : path
}

function isCurrentPage(endpoint: HTMLAnchorElement): boolean {
  if (!pageState.url) return false
  if (pageKey(endpoint.href) !== pageKey(pageState.url)) return false
  if (pageKey(endpoint.href) !== '/feed/subscriptions') return true

  // Subscriptions and each collection share the subscriptions page.
  const collection = endpoint.getAttribute('collection')
  return collection
    ? collection === pageState.lastSelectedCollection
    : !pageState.lastSelectedCollection
}

export function updateEndpointsState(): void {
  const endpoints =
    document.querySelectorAll<HTMLAnchorElement>('a.ytr-endpoint')

  endpoints.forEach((endpoint) => {
    endpoint.classList.toggle('ytr-endpoint--active', isCurrentPage(endpoint))
  })
}

export function redirectToEndpoint(href: string): void {
  const drawer = q('aside.drawer', document, { silent: true })
  const target = drawer
    ? qAll<HTMLElement>('aside.entryLink', drawer, { silent: true }).find(
        (link) => link.getAttribute('href') === href,
      )
    : undefined
  // Clicking YouTube's own link keeps the navigation inside the SPA.
  if (target) {
    target.click()
  } else {
    window.location.href = href
  }
  updateEndpointsState()
}

/** Fills a sidebar row (link or button) with its icons and label. */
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
  onClick: (() => void) | null,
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
      event.preventDefault()
      if (onClick) onClick()

      redirectToEndpoint(href)
    },
    { signal },
  )

  return endpoint
}
