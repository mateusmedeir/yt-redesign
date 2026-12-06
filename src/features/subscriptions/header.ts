import { createButton } from '../../components/button'
import { writeCollectionsPageHandoff } from '../../storage/handoff'
import { pageState } from '../../utils/page-state'
import { redirectToEndpoint } from '../sidebar/endpoint'

async function navigateAfterSavingPageRequest(
  collectionToEdit: string | null,
): Promise<void> {
  await writeCollectionsPageHandoff(collectionToEdit)
  redirectToEndpoint('/feed/channels')
}

function createManageCollectionButton(
  selectedCollection: string | null,
): HTMLButtonElement {
  return createButton({
    text: 'Manage Collections',
    textSize: 'small',
    className: 'ytr-subscriptions__manage-collection',
    onclick: () => {
      void navigateAfterSavingPageRequest(selectedCollection)
    },
  })
}

function createSubscriptionsHeader(
  parent: Element,
  wrapper: Element,
  selectedCollection: string | null,
): {
  header: Element
  titleSpan: HTMLSpanElement
  titleText: HTMLSpanElement
} {
  const header = document.createElement('div')
  header.classList.add('ytr-subscriptions__header')
  parent.insertBefore(header, wrapper)

  const headerTitle = document.createElement('h2')
  headerTitle.classList.add('ytr-text', 'ytr-text-xl', 'ytr-subscriptions__title')
  header.appendChild(headerTitle)

  const titleSpan = document.createElement('span')
  titleSpan.classList.add('ytr-subscriptions__title-span')
  headerTitle.appendChild(titleSpan)

  const titleText = document.createElement('span')
  titleText.classList.add('ytr-subscriptions__title-text')
  headerTitle.appendChild(titleText)

  header.appendChild(
    createButton({
      text: 'Manage Subscriptions',
      textSize: 'small',
      href: '/feed/channels',
      className: 'ytr-subscriptions__manage-subscriptions',
    }),
  )
  header.appendChild(createManageCollectionButton(selectedCollection))

  return { header, titleSpan, titleText }
}

function reuseSubscriptionsHeader(
  existingHeader: Element,
  selectedCollection: string | null,
): {
  header: Element
  titleSpan: Element
  titleText: Element
} | null {
  const titleSpan = existingHeader.querySelector(
    '.ytr-subscriptions__title-span',
  )
  const titleText = existingHeader.querySelector(
    '.ytr-subscriptions__title-text',
  )
  const manageButton = existingHeader.querySelector(
    '.ytr-subscriptions__manage-collection',
  )
  if (!titleSpan || !titleText || !manageButton) return null

  manageButton.replaceWith(createManageCollectionButton(selectedCollection))
  return { header: existingHeader, titleSpan, titleText }
}

export function subscriptionsPageHeader(): boolean {
  const { selectedCollection } = pageState

  const wrapper = document.querySelector(
    'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
  )
  if (!wrapper) return false

  // A matched descendant of ytd-browse always has a parent element.
  const parent = wrapper.parentElement!

  const existingHeader = parent.querySelector('.ytr-subscriptions__header')
  const reused = existingHeader
    ? reuseSubscriptionsHeader(existingHeader, selectedCollection)
    : null

  if (existingHeader && !reused) {
    existingHeader.remove()
  }

  const { header, titleSpan, titleText } =
    reused ?? createSubscriptionsHeader(parent, wrapper, selectedCollection)

  header.setAttribute('collection-selected', selectedCollection || '')
  header.setAttribute('is-collection-selected', String(!!selectedCollection))

  if (selectedCollection) {
    titleSpan.textContent = 'Collection: '
    titleText.textContent = selectedCollection
  } else {
    titleSpan.textContent = ''
    titleText.textContent = 'Subscriptions'
  }

  return true
}
