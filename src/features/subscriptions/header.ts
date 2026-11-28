import { createButton } from '../../components/button'

function createManageCollectionButton(
  selectedCollection: string | null,
): HTMLButtonElement {
  return createButton({
    text: 'Manage Collections',
    textSize: 'small',
    href: '/feed/channels',
    className: 'ytr-subscriptions__manage-collection',
    onclick: () => {
      localStorage.setItem('ytr-selected-collections-tab', 'collections')
      localStorage.setItem('ytr-collection-to-edit', selectedCollection || '')
    },
  })
}

export function subscriptionsPageHeader(): boolean {
  const selectedCollection = localStorage.getItem('yt-collection-selected')

  const wrapper = document.querySelector(
    'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
  )
  if (!wrapper) return false

  // A matched descendant of ytd-browse always has a parent element.
  const parent = wrapper.parentElement!

  let subscriptionsHeader = parent.querySelector('.ytr-subscriptions__header')
  let headerTitleSpan: Element
  let headerTitleText: Element

  if (!subscriptionsHeader) {
    subscriptionsHeader = document.createElement('div')
    subscriptionsHeader.classList.add('ytr-subscriptions__header')
    parent.insertBefore(subscriptionsHeader, wrapper)

    const headerTitle = document.createElement('h2')
    headerTitle.classList.add('text')
    headerTitle.classList.add('text-xl')
    headerTitle.classList.add('ytr-subscriptions__title')
    subscriptionsHeader.appendChild(headerTitle)

    headerTitleSpan = document.createElement('span')
    headerTitleSpan.classList.add('ytr-subscriptions__title-span')
    headerTitle.appendChild(headerTitleSpan)

    headerTitleText = document.createElement('span')
    headerTitleText.classList.add('ytr-subscriptions__title-text')
    headerTitle.appendChild(headerTitleText)

    const headerManageSubscriptionsButton = createButton({
      text: 'Manage Subscriptions',
      textSize: 'small',
      href: '/feed/channels',
      className: 'ytr-subscriptions__manage-subscriptions',
    })
    subscriptionsHeader.appendChild(headerManageSubscriptionsButton)

    subscriptionsHeader.appendChild(
      createManageCollectionButton(selectedCollection),
    )
  } else {
    // TODO(phase-2): throws when the existing header is incomplete.
    headerTitleSpan = subscriptionsHeader.querySelector(
      '.ytr-subscriptions__title-span',
    )!
    headerTitleText = subscriptionsHeader.querySelector(
      '.ytr-subscriptions__title-text',
    )!

    subscriptionsHeader.removeChild(
      subscriptionsHeader.querySelector(
        '.ytr-subscriptions__manage-collection',
      )!,
    )
    subscriptionsHeader.appendChild(
      createManageCollectionButton(selectedCollection),
    )
  }

  subscriptionsHeader.setAttribute(
    'collection-selected',
    selectedCollection || '',
  )
  subscriptionsHeader.setAttribute(
    'is-collection-selected',
    String(!!selectedCollection),
  )

  if (selectedCollection) {
    headerTitleSpan.textContent = 'Collection: '
    headerTitleText.textContent = selectedCollection
  } else {
    headerTitleSpan.textContent = ''
    headerTitleText.textContent = 'Subscriptions'
  }

  return true
}
