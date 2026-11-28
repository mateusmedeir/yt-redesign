import { createButton } from '../../components/button'
import { createDialog } from '../../components/dialog'
import { createFormContent } from '../../components/form'
import { createInput, getInputValue } from '../../components/input'
import {
  createMultSelect,
  getMultSelectValue,
} from '../../components/mult-select'
import { icons } from '../../utils/assets'
import { insertAsideCollectionsContent } from '../sidebar/collections-list'
import { loadChannelToCollectionsMap } from '../subscriptions/channel-map'
import { buildCollectionChannels } from './channels'
import {
  type ChannelData,
  collectionsState,
  findSubscribedChannelElement,
} from './state'

type CollectionEntry = [string, Record<string, ChannelData>]

export function upsertCollectionCallback(): void {
  // TODO(phase-2): throws when the collections page is not in the DOM.
  collectionsPageList(
    document.querySelector(
      "ytd-browse[page-subtype='subscriptions-channels']",
    )!,
    true,
  )

  const asideCollectionContent = document.querySelector(
    '.collapsible-content .yt-collections__content',
  )
  if (asideCollectionContent) {
    asideCollectionContent.innerHTML = ''
    insertAsideCollectionsContent(asideCollectionContent)
  }
  loadChannelToCollectionsMap()
}

function readUpdateForm(form: Element) {
  // The form is built by createUpdateDialog, with both fields.
  const nameInput = form.querySelector("[data-name='collection-name']")!
  const channelsInput = form.querySelector(
    "[data-name='collection-channels']",
  )!
  return { nameInput, channelsInput }
}

function validateUpdateForm(form: Element): boolean {
  const { nameInput, channelsInput } = readUpdateForm(form)
  const { value: name, defaultValue: oldName } = getInputValue(nameInput)
  if (!name || name.length < 1) return false

  const channels = getMultSelectValue(channelsInput).value
  if (!channels || channels.length < 1) return false
  const { collections } = collectionsState
  if (!collections || !collections[oldName as string]) return false

  return true
}

function submitUpdateForm(event: SubmitEvent): void {
  const form = event.target as HTMLFormElement
  if (!validateUpdateForm(form)) return

  const { nameInput, channelsInput } = readUpdateForm(form)
  const { value: name, defaultValue } = getInputValue(nameInput)
  const oldName = defaultValue as string

  const collectionChannels = buildCollectionChannels(
    getMultSelectValue(channelsInput).value,
  )

  // Validation guarantees both the collections and the old entry.
  const collections = collectionsState.collections!

  // TODO(phase-2): renaming onto an existing name overwrites it silently.
  Object.defineProperty(
    collections,
    name,
    Object.getOwnPropertyDescriptor(collections, oldName)!,
  )
  delete collections[oldName]
  collections[name] = collectionChannels
  localStorage.setItem('yt-collections', JSON.stringify(collections))

  upsertCollectionCallback()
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

  return createDialog({
    title: 'Manage Collection',
    content: formContent,
    onSubmit: submitUpdateForm,
    isOpen: localStorage.getItem('ytr-collection-to-edit') === collection[0],
    submitText: 'Save',
    validateForm: validateUpdateForm,
  })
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
  collectionTitle.innerHTML = collection[0]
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
      // TODO(phase-2): throws when the card has no link.
      channelElement.querySelector<HTMLElement>('a#main-link')!.click()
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
    channelName.innerHTML = name
    channelTitle.appendChild(channelName)

    // TODO(phase-2): throws when the card has no badge element.
    if (
      !channelElement.querySelector<HTMLElement>(
        'ytd-badge-supported-renderer.ytd-channel-name',
      )!.hidden
    ) {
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
    // TODO(phase-2): throws when the card has no subscriber count.
    channelSubscribers.innerHTML = channelElement.querySelector(
      '#metadata #video-count',
    )!.innerHTML
    channelMetadata.appendChild(channelSubscribers)

    channelInfo.appendChild(channelTitle)
    channelInfo.appendChild(channelMetadata)

    channelWrapper.appendChild(channelInfo)

    collectionChannels.appendChild(channelWrapper)
  })

  collectionWrapper.appendChild(collectionChannels)

  return collectionWrapper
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
  if (existingCollections && !isUpdate) {
    const collectionToEdit = localStorage.getItem('ytr-collection-to-edit')
    if (!collectionToEdit) return true

    // TODO(phase-2): the name is interpolated without CSS.escape.
    const collectionToEditElement = existingCollections.querySelector(
      '.yt-collections__collection[collection-name="' + collectionToEdit + '"]',
    )
    if (!collectionToEditElement) return true

    const collectionToEditDialogButton =
      collectionToEditElement.querySelector<HTMLElement>(
        '.yt-collection__header-manage button',
      )
    if (collectionToEditDialogButton) collectionToEditDialogButton.click()

    return true
  } else if (existingCollections && isUpdate)
    existingCollections.remove()

  const content = wrapper.querySelector('#primary')

  const collectionsWrapper = document.createElement('div')
  collectionsWrapper.classList.add('yt-collections__collections')

  Object.entries(collections).forEach((collection) => {
    collectionsWrapper.appendChild(createListItem(collection))
  })

  // TODO(phase-2): throws when #primary is missing or empty.
  const container = content!.firstChild!
  container.insertBefore(collectionsWrapper, container.firstChild)

  return true
}
