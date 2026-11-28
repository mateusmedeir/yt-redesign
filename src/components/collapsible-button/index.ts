import { createEndpoint } from '../../features/sidebar/endpoint'
import { icons } from '../../utils/assets'
import { pageState, triggerObserver } from '../../utils/page-state'

export function createCollapsible(
  title: Node,
  content: Node | null,
): HTMLDivElement {
  const collapsibleWrapper = document.createElement('div')
  collapsibleWrapper.classList.add('collapsible')

  const collapsibleTitle = document.createElement('div')
  collapsibleTitle.classList.add('collapsible-title')
  collapsibleTitle.appendChild(title)

  const collapsibleHr = document.createElement('hr')
  collapsibleHr.classList.add('divider--vertical')
  collapsibleHr.classList.add('collapsible--hr')

  const collapsibleButton = document.createElement('button')
  collapsibleButton.classList.add('button')
  collapsibleButton.classList.add('collapsible-button')
  collapsibleButton.onclick = () => {
    collapsibleWrapper.classList.toggle('collapsible--open')
  }

  const collapsibleButtonIcon = document.createElement('img')
  collapsibleButtonIcon.src = icons.arrowDown()
  collapsibleButton.appendChild(collapsibleButtonIcon)

  const collapsibleHeader = document.createElement('div')
  collapsibleHeader.classList.add('collapsible-header')
  collapsibleHeader.appendChild(collapsibleTitle)
  collapsibleHeader.appendChild(collapsibleHr)
  collapsibleHeader.appendChild(collapsibleButton)

  collapsibleWrapper.appendChild(collapsibleHeader)

  const collapsibleContent = document.createElement('div')
  collapsibleContent.classList.add('collapsible-content')
  if (content) {
    collapsibleContent.appendChild(content)
  }

  collapsibleWrapper.appendChild(collapsibleContent)

  return collapsibleWrapper
}

export function createCollapsibleButton({
  title,
  endpoint,
  icon = null,
  iconActive = null,
  onClick = null,
}: {
  title: string
  endpoint: string
  icon?: string | null
  iconActive?: string | null
  onClick?: (() => void) | null
}): HTMLAnchorElement {
  return createEndpoint(endpoint, title, icon, iconActive, () => {
    if (onClick) {
      onClick()
    }
    pageState.url = null
    triggerObserver()
  })
}
