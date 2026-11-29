import { createButton } from '../../components/button'
import { createDialog } from '../../components/dialog'
import { createFormContent } from '../../components/form'
import { createInput } from '../../components/input'
import { createMultSelect } from '../../components/mult-select'
import { icons } from '../../utils/assets'
import { replaceEntry } from '../../utils/object'
import { insertAsideCollectionsContent } from '../sidebar/collections-list'
import { loadChannelToCollectionsMap } from '../subscriptions/channel-map'
import { channelsNotOffered, updateCollectionChannels } from './channels'
import { createDeleteButton } from './delete-button'
import { readCollectionForm } from './form'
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
  const wrapper = document.querySelector(
    "ytd-browse[page-subtype='subscriptions-channels']",
  )
  if (wrapper) {
    collectionsPageList(wrapper, true)
  }

  const asideCollectionContent = document.querySelector(
    '.collapsible-content .yt-collections__content',
  )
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
  return Array.from(scope.querySelectorAll('.yt-collections__collection'))
    .find((collection) => collection.getAttribute('collection-name') === name)
    ?.querySelector<HTMLElement>('.yt-collection__header-manage button')
}

function focusCollectionControl(name: string | undefined): void {
  const manageButton =
    name === undefined ? null : manageButtonOf(document, name)
  const control =
    manageButton ??
    document.querySelector<HTMLElement>('.yt-collections__add-wrapper button')
  control?.focus()
}

function validateUpdateForm(form: Element): boolean {
  const { name, oldName, channels, offeredChannels } = readCollectionForm(form)
  if (!name || !hasCollection(oldName)) return false

  const stored = collectionsState.collections![oldName]!
  const keepsAChannel =
    channels.length > 0 ||
    channelsNotOffered(stored, offeredChannels).length > 0
  if (!keepsAChannel) return false

  return name === oldName || !isNameTaken(name, oldName)
}

function submitUpdateForm(event: SubmitEvent): void | (() => void) {
  const form = event.target as HTMLFormElement
  if (!validateUpdateForm(form)) return

  const { name, oldName, channels, offeredChannels } = readCollectionForm(form)
  const collections = collectionsState.collections!
  saveCollections(
    replaceEntry(
      collections,
      oldName,
      name,
      updateCollectionChannels(collections[oldName]!, offeredChannels, channels),
    ),
  )

  upsertCollectionCallback()
  return () => focusCollectionControl(name)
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

function createUpdateDialog(collection: CollectionEntry): HTMLDialogElement {
  const nameInput = createInput({
    label: 'Name',
    name: 'collection-name',
    placeholder: 'Ex: Gaming',
    defaultValue: collection[0],
  })

  const channelsMultSelect = createMultSelect(
    'Channels',
    'collection-channels',
    'Search channels',
    Object.keys(collectionsState.subscribedChannels).map((channel) => {
      return {
        label: channel,
        value: channel,
        checked: !!collection[1][channel],
      }
    }),
  )

  const formContent = createFormContent([nameInput, channelsMultSelect])
  formContent.classList.add('yt-collections__form')

  const deleteButton = createDeleteButton(() => {
    const neighbour = deleteCollection(collection[0])
    dialog.close()
    upsertCollectionCallback()
    focusCollectionControl(neighbour)
  })

  const dialog = createDialog({
    title: 'Manage Collection',
    content: formContent,
    onSubmit: submitUpdateForm,
    submitText: 'Save',
    validateForm: validateUpdateForm,
    headerAction: deleteButton.button,
  })
  dialog.appendChild(deleteButton.announcement)
  dialog.addEventListener('close', deleteButton.disarm)
  dialog.addEventListener('click', (event) => {
    if (!deleteButton.button.contains(event.target as Node)) {
      deleteButton.disarm()
    }
  })

  return dialog
}

function createListItem(collection: CollectionEntry): HTMLDivElement {
  const collectionWrapper = document.createElement('div')
  collectionWrapper.classList.add('yt-collections__collection')
  collectionWrapper.setAttribute('collection-name', collection[0])

  const collectionHeaderWrapper = document.createElement('button')
  collectionHeaderWrapper.classList.add('button')
  collectionHeaderWrapper.classList.add('yt-collection__header-wrapper')
  collectionHeaderWrapper.onclick = () => {
    collectionWrapper.classList.toggle('yt-collections__collection--collapsed')
  }

  const collectionHeader = document.createElement('div')
  collectionHeader.classList.add('yt-collection__header')
  collectionHeaderWrapper.appendChild(collectionHeader)

  const collectionTitle = document.createElement('h3')
  collectionTitle.classList.add('yt-collection__title')
  collectionTitle.classList.add('text-lg')
  collectionTitle.textContent = collection[0]
  collectionHeader.appendChild(collectionTitle)

  const collectionHeaderActions = document.createElement('div')
  collectionHeaderActions.classList.add('yt-collection__header-actions')
  collectionHeaderWrapper.appendChild(collectionHeaderActions)

  const collectionHeaderManage = document.createElement('div')
  collectionHeaderManage.classList.add('yt-collection__header-manage')
  collectionHeaderActions.appendChild(collectionHeaderManage)

  const collectionHeaderManageDialog = createUpdateDialog(collection)

  const collectionHeaderManageButton = createButton({
    text: 'Manage Collection',
    textSize: 'small',
    onclick: (event) => {
      event.stopPropagation()
      collectionHeaderManageDialog.showModal()
    },
  })
  collectionHeaderManage.appendChild(collectionHeaderManageButton)

  const collectionHeaderCollapse = document.createElement('img')
  collectionHeaderCollapse.classList.add('yt-collection__header-collapse')
  collectionHeaderCollapse.src = icons.arrowDown()
  collectionHeaderActions.appendChild(collectionHeaderCollapse)

  collectionWrapper.appendChild(collectionHeaderWrapper)

  const collectionChannels = document.createElement('div')
  collectionChannels.classList.add('yt-collection__channels')

  Object.entries(collection[1]).forEach(([name, data]) => {
    const channelElement = findSubscribedChannelElement(name)
    if (!channelElement) return

    const channelWrapper = document.createElement('button')
    channelWrapper.classList.add('button')
    channelWrapper.classList.add('yt-collection__channel')
    channelWrapper.onclick = () => {
      channelElement.querySelector<HTMLElement>('a#main-link')?.click()
    }

    const channelAvatar = document.createElement('img')
    channelAvatar.classList.add('yt-collection__channel-avatar')
    channelAvatar.src = data.img
    channelWrapper.appendChild(channelAvatar)

    const channelInfo = document.createElement('div')
    channelInfo.classList.add('yt-collection__channel-info')

    const channelTitle = document.createElement('div')
    channelTitle.classList.add('yt-collection__channel-title')

    const channelName = document.createElement('p')
    channelName.classList.add('yt-collection__channel-name')
    channelName.classList.add('text-lg')
    channelName.textContent = name
    channelTitle.appendChild(channelName)

    const verifiedBadge = channelElement.querySelector<HTMLElement>(
      'ytd-badge-supported-renderer.ytd-channel-name',
    )
    if (verifiedBadge && !verifiedBadge.hidden) {
      const channelVerified = document.createElement('img')
      channelVerified.classList.add('yt-collection__channel-verified')
      channelVerified.src = icons.verified()
      channelTitle.appendChild(channelVerified)
    }

    const channelMetadata = document.createElement('div')
    channelMetadata.classList.add('yt-collection__channel-metadata')
    channelMetadata.classList.add('text-sm')

    const channelSubscribers = document.createElement('p')
    channelSubscribers.classList.add('yt-collection__channel-subscribers')
    channelSubscribers.textContent =
      channelElement
        .querySelector('#metadata #video-count')
        ?.textContent?.trim() || data.subscribers
    channelMetadata.appendChild(channelSubscribers)

    channelInfo.appendChild(channelTitle)
    channelInfo.appendChild(channelMetadata)

    channelWrapper.appendChild(channelInfo)

    collectionChannels.appendChild(channelWrapper)
  })

  collectionWrapper.appendChild(collectionChannels)

  return collectionWrapper
}

export function openCollectionEditor(page: Element, name: string): void {
  manageButtonOf(page, name)?.click()
}

export function collectionsPageList(
  wrapper: Element,
  isUpdate = false,
): boolean {
  const { collections } = collectionsState
  if (!collections) return true

  const existingCollections = wrapper.querySelector(
    '.yt-collections__collections',
  )
  if (existingCollections && !isUpdate) return true

  const container = wrapper.querySelector('#primary')?.firstElementChild
  if (!container) return false

  if (existingCollections && isUpdate) {
    existingCollections.remove()
  }

  const collectionsWrapper = document.createElement('div')
  collectionsWrapper.classList.add('yt-collections__collections')

  Object.entries(collections).forEach((collection) => {
    collectionsWrapper.appendChild(createListItem(collection))
  })

  container.insertBefore(collectionsWrapper, container.firstChild)

  return true
}
