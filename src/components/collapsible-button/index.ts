import { createEndpoint, fillEndpoint } from '../../features/sidebar/endpoint'
import { icons } from '../../utils/assets'
import { notifyRouteRefresh } from '../../utils/page-state'

const TOGGLE_HEADER_CLASS = 'ytr-endpoint--toggle'

export interface CollapsibleOptions {
  open?: boolean
  signal?: AbortSignal
  onToggle?: (open: boolean) => void
}

function createChevron(): HTMLImageElement {
  const chevronIcon = document.createElement('img')
  chevronIcon.src = icons.arrowDown()
  chevronIcon.alt = ''
  return chevronIcon
}

export function createCollapsible(
  header: HTMLElement,
  content: Node | null,
  { open = false, signal, onToggle }: CollapsibleOptions = {},
): HTMLDivElement {
  const wrapper = document.createElement('div')
  wrapper.classList.add('ytr-collapsible')

  const toggles: HTMLElement[] = []
  const headerRow = document.createElement('div')
  headerRow.classList.add('ytr-collapsible__header')
  headerRow.append(...createHeaderParts(header, toggles))

  const contentWrapper = document.createElement('div')
  contentWrapper.classList.add('ytr-collapsible__content')
  if (content) contentWrapper.appendChild(content)

  wrapper.append(headerRow, contentWrapper)

  const render = (isOpen: boolean) => {
    wrapper.classList.toggle('ytr-collapsible--open', isOpen)
    toggles.forEach((toggle) =>
      toggle.setAttribute('aria-expanded', String(isOpen)),
    )
  }
  render(open)

  toggles.forEach((toggle) =>
    toggle.addEventListener(
      'click',
      () => {
        const isOpen = !wrapper.classList.contains('ytr-collapsible--open')
        render(isOpen)
        onToggle?.(isOpen)
      },
      { signal },
    ),
  )

  return wrapper
}

function createHeaderParts(
  header: HTMLElement,
  toggles: HTMLElement[],
): HTMLElement[] {
  const title = document.createElement('div')
  title.classList.add('ytr-collapsible__title')
  title.appendChild(header)

  const divider = document.createElement('span')
  divider.classList.add('ytr-collapsible__divider')

  const chevron = document.createElement('button')
  chevron.type = 'button'
  chevron.classList.add('ytr-collapsible__toggle')
  chevron.setAttribute('aria-label', header.textContent ?? '')

  chevron.appendChild(createChevron())

  toggles.push(chevron)
  if (header.classList.contains(TOGGLE_HEADER_CLASS)) toggles.push(header)

  return [title, divider, chevron]
}

export function createCollapsibleButton({
  title,
  endpoint,
  icon = null,
  iconActive = null,
  onClick = null,
  signal,
}: {
  title: string
  endpoint: string
  icon?: string | null
  iconActive?: string | null
  onClick?: (() => void) | null
  signal?: AbortSignal
}): HTMLAnchorElement {
  return createEndpoint(
    endpoint,
    title,
    icon,
    iconActive,
    () => {
      if (onClick) {
        onClick()
      }
      notifyRouteRefresh()
    },
    false,
    signal,
  )
}

export function createCollapsibleToggle({
  title,
  icon = null,
}: {
  title: string
  icon?: string | null
}): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.classList.add(TOGGLE_HEADER_CLASS)
  fillEndpoint(button, title, icon, null)
  return button
}
