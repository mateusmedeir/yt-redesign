import { createButton } from '../../components/button'
import { createDialog } from '../../components/dialog'
import { icons } from '../../utils/assets'
import {
  createHtmlElement,
  createIconImage,
  queryOwn,
  queryOwnAll,
} from '../../utils/dom'
import { replaceEntry } from '../../utils/object'
import { PROBE, q } from '../../youtube/selectors'
import { insertAsideCollectionsContent } from '../sidebar/collections-list'
import { loadChannelToCollectionsMap } from '../subscriptions/channel-map'
import { createDeleteButton } from './delete-button'
import { createCollectionForm } from './form'
import {
  type ChannelData,
  collectionsState,
  findSubscribedChannelElement,
  hasCollection,
  isNameTaken,
  saveCollections,
} from './state'

type CollectionEntry = [string, Record<string, ChannelData>]

export function upsertCollectionCallback(): void {
  const wrapper = q('collections.page', document, PROBE)
  if (wrapper) {
    collectionsPageList(wrapper, true)
  }

  const asideCollectionContent = queryOwn('yt-collections__content')
  if (asideCollectionContent) {
    asideCollectionContent.replaceChildren()
    insertAsideCollectionsContent(asideCollectionContent)
  }
  loadChannelToCollectionsMap()
}

function manageButtonOf(
  scope: ParentNode,
  name: string,
): HTMLElement | null | undefined {
  const collection = queryOwnAll('yt-collections__collection', scope).find(
    (candidate) => candidate.getAttribute('collection-name') === name,
  )
  return collection && queryOwn<HTMLElement>('ytr-collection__manage-button', collection)
}

function focusCollectionControl(name: string | undefined): void {
  const manageButton =
    name === undefined ? null : manageButtonOf(document, name)
  const control =
    manageButton ??
    queryOwn<HTMLElement>('ytr-collections__add-button')
  control?.focus()
}

function deleteCollection(name: string): string | undefined {
  const names = Object.keys(collectionsState.collections ?? {})
  const position = names.indexOf(name)
  const neighbour = names[position + 1] ?? names[position - 1]

  const remaining = { ...collectionsState.collections }
  delete remaining[name]
  saveCollections(remaining)

  return neighbour
}

function createUpdateDialog(
  collection: CollectionEntry,
  signal: AbortSignal,
): HTMLDialogElement {
  const form = createCollectionForm({
    intent: 'update',
    collection,
    onSubmit: ({ name, oldName, rawName, channels }) => {
      if (!hasCollection(oldName)) {
        dialog.close()
        return
      }

      const keepsStoredName = rawName === oldName && isNameTaken(name, oldName)
      const key = keepsStoredName ? oldName : name
      saveCollections(
        replaceEntry(collectionsState.collections!, oldName, key, channels),
      )

      upsertCollectionCallback()
      dialog.close()
      focusCollectionControl(key)
    },
    signal,
  })

  const deleteButton = createDeleteButton(
    collection[0],
    () => {
      const neighbour = deleteCollection(collection[0])
      dialog.close()
      upsertCollectionCallback()
      focusCollectionControl(neighbour)
    },
    signal,
  )

  const dialog = createDialog({
    title: 'Manage Collection',
    content: form,
    headerActions: [deleteButton],
    footerActions: [
      createButton({
        text: 'Cancel',
        variant: 'default',
        onclick: () => dialog.close(),
      }),
      createButton({
        text: 'Save',
        variant: 'accent',
        type: 'submit',
        form: form.id,
      }),
    ],
    onClose: () => form.reset(),
    signal,
  })
  return dialog
}

function createListItem(
  collection: CollectionEntry,
  signal: AbortSignal,
): HTMLDivElement {
  const collectionWrapper = createHtmlElement(
    'div',
    'yt-collections__collection',
  )
  collectionWrapper.setAttribute('collection-name', collection[0])

  const collectionTitle = createHtmlElement(
    'h3',
    'yt-collection__title ytr-text-lg',
  )
  collectionTitle.textContent = collection[0]

  const collectionHeaderManageDialog = createUpdateDialog(collection, signal)

  const collectionHeaderManageButton = createButton({
    text: 'Manage Collection',
    className: 'ytr-collection__manage-button',
    textSize: 'small',
    onclick: (event) => {
      event.stopPropagation()
      collectionHeaderManageDialog.showModal()
    },
  })

  const collectionHeaderWrapper = createHtmlElement(
    'button',
    'ytr-button-base yt-collection__header-wrapper',
    createHtmlElement('div', 'yt-collection__header', collectionTitle),
    createHtmlElement(
      'div',
      'yt-collection__header-actions',
      createHtmlElement(
        'div',
        'yt-collection__header-manage',
        collectionHeaderManageButton,
      ),
      createIconImage(icons.arrowDown(), 'yt-collection__header-collapse'),
    ),
  )
  collectionHeaderWrapper.onclick = () => {
    collectionWrapper.classList.toggle('yt-collections__collection--collapsed')
  }

  collectionWrapper.appendChild(collectionHeaderWrapper)

  const collectionChannels = createHtmlElement('div', 'yt-collection__channels')

  Object.entries(collection[1]).forEach(([name, data]) => {
    const channelElement = findSubscribedChannelElement(name)
    if (!channelElement) return

    const channelAvatar = createHtmlElement(
      'img',
      'yt-collection__channel-avatar',
    )
    channelAvatar.src = data.img

    const channelName = createHtmlElement(
      'p',
      'yt-collection__channel-name ytr-text-lg',
    )
    channelName.textContent = name
    const channelTitle = createHtmlElement(
      'div',
      'yt-collection__channel-title',
      channelName,
    )

    const verifiedBadge = q<HTMLElement>(
      'collections.verifiedBadge',
      channelElement,
      PROBE,
    )
    if (verifiedBadge && !verifiedBadge.hidden) {
      channelTitle.appendChild(
        createIconImage(icons.verified(), 'yt-collection__channel-verified'),
      )
    }

    const channelSubscribers = createHtmlElement(
      'p',
      'yt-collection__channel-subscribers',
    )
    channelSubscribers.textContent =
      q(
        'collections.channelSubscribers',
        channelElement,
        PROBE,
      )?.textContent?.trim() || data.subscribers

    const channelWrapper = createHtmlElement(
      'button',
      'ytr-button-base yt-collection__channel',
      channelAvatar,
      createHtmlElement(
        'div',
        'yt-collection__channel-info',
        channelTitle,
        createHtmlElement(
          'div',
          'yt-collection__channel-metadata ytr-text-sm',
          channelSubscribers,
        ),
      ),
    )
    channelWrapper.onclick = () => {
      q<HTMLElement>('collections.channelLink', channelElement, PROBE)?.click()
    }

    collectionChannels.appendChild(channelWrapper)
  })

  collectionWrapper.appendChild(collectionChannels)

  return collectionWrapper
}

export function openCollectionEditor(page: Element, name: string): void {
  manageButtonOf(page, name)?.click()
}

let activeListController: AbortController | null = null
let activeFeatureSignal: AbortSignal | undefined

export function collectionsPageList(
  wrapper: Element,
  isUpdate = false,
  signal?: AbortSignal,
): boolean {
  const featureSignal = signal ?? (isUpdate ? activeFeatureSignal : undefined)
  if (featureSignal?.aborted) return false

  const { collections } = collectionsState
  if (!collections) return true

  const existingCollections = queryOwn('yt-collections__collections', wrapper)
  if (existingCollections && !isUpdate) return true

  const container = q('collections.primaryContainer', wrapper, PROBE)
    ?.firstElementChild
  if (!container) return false

  activeListController?.abort()
  if (existingCollections && isUpdate) {
    existingCollections.remove()
  }

  const renderController = new AbortController()
  activeListController = renderController
  activeFeatureSignal = featureSignal
  featureSignal?.addEventListener(
    'abort',
    () => {
      renderController.abort()
      if (activeListController === renderController) {
        activeListController = null
      }
    },
    { signal: renderController.signal },
  )

  const collectionsWrapper = createHtmlElement(
    'div',
    'yt-collections__collections',
  )
  renderController.signal.addEventListener(
    'abort',
    () => collectionsWrapper.remove(),
    { once: true },
  )

  Object.entries(collections).forEach((collection) => {
    collectionsWrapper.appendChild(
      createListItem(collection, renderController.signal),
    )
  })

  container.insertBefore(collectionsWrapper, container.firstChild)

  return true
}
