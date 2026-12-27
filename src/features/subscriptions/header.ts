import { createButton } from '../../components/button'
import { translate, translateNodes } from '../../i18n'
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
    text: translate('manageCollections'),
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
): { header: Element; title: Element } {
  const title = createHtmlElement(
    'h2',
    'ytr-text ytr-text-xl ytr-subscriptions__title',
  )
  const header = createHtmlElement('div', 'ytr-subscriptions__header', title)
  parent.insertBefore(header, wrapper)

  header.appendChild(
    createButton({
      text: translate('manageSubscriptions'),
      textSize: 'small',
      href: '/feed/channels',
      className: 'ytr-subscriptions__manage-subscriptions',
    }),
  )
  header.appendChild(createManageCollectionButton(selectedCollection))

  return { header, title }
}

function reuseSubscriptionsHeader(
  existingHeader: Element,
  selectedCollection: string | null,
): { header: Element; title: Element } | null {
  const title = queryOwn('ytr-subscriptions__title', existingHeader)
  const manageButton = queryOwn('ytr-subscriptions__manage-collection', existingHeader)
  if (!title || !manageButton) return null

  manageButton.replaceWith(createManageCollectionButton(selectedCollection))
  return { header: existingHeader, title }
}

function renderTitle(title: Element, selectedCollection: string | null): void {
  const titleText = createHtmlElement('span', 'ytr-subscriptions__title-text')
  if (!selectedCollection) {
    titleText.textContent = translate('subscriptions')
    title.replaceChildren(titleText)
    return
  }

  titleText.textContent = selectedCollection
  title.replaceChildren(
    ...translateNodes('collectionHeading', { name: titleText }).map((piece) => {
      if (typeof piece !== 'string') return piece
      const titleSpan = createHtmlElement('span', 'ytr-subscriptions__title-span')
      titleSpan.textContent = piece
      return titleSpan
    }),
  )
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

  const { header, title } =
    reused ?? createSubscriptionsHeader(parent, wrapper, selectedCollection)

  header.setAttribute('collection-selected', selectedCollection || '')
  header.setAttribute('is-collection-selected', String(!!selectedCollection))
  renderTitle(title, selectedCollection)

  return true
}
