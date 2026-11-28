import { pageState } from '../../utils/page-state'

export function updateEndpointsState(): void {
  const endpoints =
    document.querySelectorAll<HTMLAnchorElement>('a.ytr-endpoint')

  endpoints.forEach((endpoint) => {
    // `String(null)` is what `endsWith(null)` compares against.
    if (endpoint.href.endsWith(String(pageState.url))) {
      if (endpoint.href.includes('/feed/subscriptions')) {
        const endpointCollection = endpoint.getAttribute('collection')
        if (endpointCollection) {
          if (endpointCollection == pageState.lastSelectedCollection)
            endpoint.classList.add('ytr-endpoint--active')
          else endpoint.classList.remove('ytr-endpoint--active')
        } else {
          if (!pageState.lastSelectedCollection)
            endpoint.classList.add('ytr-endpoint--active')
          else endpoint.classList.remove('ytr-endpoint--active')
        }
      } else endpoint.classList.add('ytr-endpoint--active')
    } else {
      endpoint.classList.remove('ytr-endpoint--active')
    }
  })
}

export function redirectToEndpoint(href: string): void {
  const target = document.querySelector<HTMLElement>(
    `#content.ytd-app tp-yt-app-drawer .yt-simple-endpoint.ytd-guide-entry-renderer[href="${CSS.escape(
      href,
    )}"]`,
  )
  if (target) {
    target.click()
  } else {
    window.location.href = href
  }
  updateEndpointsState()
}

export function createEndpoint(
  href: string,
  title: string,
  icon: string | null,
  iconActive: string | null,
  onClick: (() => void) | null,
  isCollection = false,
): HTMLAnchorElement {
  const endpoint = document.createElement('a')
  endpoint.classList.add('ytr-endpoint')
  endpoint.href = href

  if (isCollection) {
    endpoint.setAttribute('collection', title)
  }

  if (icon) {
    const endpointIcon = document.createElement('img')
    endpointIcon.src = icon
    endpointIcon.classList.add('ytr-endpoint__icon')
    if (iconActive) {
      const endpointAIcon = document.createElement('img')
      endpointAIcon.src = iconActive
      endpointAIcon.classList.add('ytr-endpoint__a-icon')

      endpoint.appendChild(endpointAIcon)
    }

    endpoint.appendChild(endpointIcon)
  }

  const endpointText = document.createElement('p')
  endpointText.classList.add('ytr-endpoint__text')
  endpointText.textContent = title
  endpoint.appendChild(endpointText)

  endpoint.onclick = (event) => {
    event.preventDefault()
    if (onClick) onClick()

    redirectToEndpoint(href)
  }

  return endpoint
}
