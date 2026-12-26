import { createButton } from '../../components/button'
import { writeCollectionsPageHandoff } from '../../storage/handoff'
import { createHtmlElement, queryOwn } from '../../utils/dom'
import { pageState } from '../../utils/page-state'
import { PROBE, q } from '../../youtube/selectors'
import { redirectToEndpoint } from '../sidebar/endpoint'

async function navigateAfterSavingPageRequest(
  collectionToEdit: string | null,
): Promise<void> {
  await writeCollectionsPageHandoff(collectionToEdit)
  void redirectToEndpoint('/feed/channels')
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
  const titleSpan = createHtmlElement('span', 'ytr-subscriptions__title-span')
  const titleText = createHtmlElement('span', 'ytr-subscriptions__title-text')
  const header = createHtmlElement(
    'div',
    'ytr-subscriptions__header',
    createHtmlElement(
      'h2',
      'ytr-text ytr-text-xl ytr-subscriptions__title',
      titleSpan,
      titleText,
    ),
  )
  parent.insertBefore(header, wrapper)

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
  const titleSpan = queryOwn('ytr-subscriptions__title-span', existingHeader)
  const titleText = queryOwn('ytr-subscriptions__title-text', existingHeader)
  const manageButton = queryOwn('ytr-subscriptions__manage-collection', existingHeader)
  if (!titleSpan || !titleText || !manageButton) return null

  manageButton.replaceWith(createManageCollectionButton(selectedCollection))
  return { header: existingHeader, titleSpan, titleText }
}

export function mountSubscriptionsHeader(): boolean {
  const { selectedCollection } = pageState

  const wrapper = q('subscriptions.feedContents', document, PROBE)
  if (!wrapper) return false

  // A matched descendant of ytd-browse always has a parent element.
  const parent = wrapper.parentElement!

  const existingHeader = queryOwn('ytr-subscriptions__header', parent)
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
