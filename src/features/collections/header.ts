import { createButton } from '../../components/button'
import { createDialog } from '../../components/dialog'
import { createFormContent } from '../../components/form'
import { createInput, getInputValue } from '../../components/input'
import {
  createMultSelect,
  getMultSelectValue,
} from '../../components/mult-select'
import { createTabs } from '../../components/tabs'
import { takeCollectionsPageHandoff } from '../../storage/handoff'
import { icons } from '../../utils/assets'
import { buildCollectionChannels } from './channels'
import { openCollectionEditor, upsertCollectionCallback } from './list'
import { collectionsState } from './state'

function createAddButton(dialog: HTMLDialogElement): HTMLButtonElement {
  return createButton({
    text: 'Create Collection',
    icon: icons.collections(),
    textSize: 'small',
    onclick: () => {
      dialog.showModal()
    },
  })
}

function readAddForm(form: Element) {
  // The form is built by createAddDialog, with both fields.
  const nameInput = form.querySelector("[data-name='collection-name']")!
  const channelsInput = form.querySelector(
    "[data-name='collection-channels']",
  )!
  return { nameInput, channelsInput }
}

function validateAddForm(form: Element): boolean {
  const { nameInput, channelsInput } = readAddForm(form)
  const name = getInputValue(nameInput).value
  if (!name || name.length < 1) return false
  if (collectionsState.collections && collectionsState.collections[name])
    return false

  const channels = getMultSelectValue(channelsInput).value
  if (!channels || channels.length < 1) return false

  return true
}

function submitAddForm(event: SubmitEvent): void {
  const form = event.target as HTMLFormElement
  if (!validateAddForm(form)) return

  const { nameInput, channelsInput } = readAddForm(form)
  const name = getInputValue(nameInput).value

  const collectionChannels = buildCollectionChannels(
    getMultSelectValue(channelsInput).value,
  )

  const collections = (collectionsState.collections ??= {})
  collections[name] = collectionChannels
  localStorage.setItem('yt-collections', JSON.stringify(collections))

  upsertCollectionCallback()
}

function createAddDialog(): HTMLDialogElement {
  const nameInput = createInput({
    label: 'Name',
    name: 'collection-name',
    placeholder: 'Ex: Gaming',
  })

  const channelsMultSelect = createMultSelect(
    'Channels',
    'collection-channels',
    'Search channels',
    Object.keys(collectionsState.subscribedChannels).map((channel) => {
      return {
        label: channel,
        value: channel,
      }
    }),
  )

  const formContent = createFormContent([nameInput, channelsMultSelect])
  formContent.classList.add('yt-collections__form')

  return createDialog({
    title: 'Create Collection',
    content: formContent,
    onSubmit: submitAddForm,
    submitText: 'Create Collection',
    validateForm: validateAddForm,
  })
}

function createAddSection(): HTMLDivElement {
  const addWrapper = document.createElement('div')
  addWrapper.classList.add('yt-collections__add-wrapper')

  const dialog = createAddDialog()

  const button = createAddButton(dialog)
  addWrapper.appendChild(button)

  return addWrapper
}

function checkTab(header: Element, tab: 'channels' | 'collections'): void {
  const input = header.querySelector<HTMLInputElement>(
    `.ytr-tabs input[value="${tab}"]`,
  )
  if (input) input.checked = true
}

function applyHandoff(page: Element, header: Element): void {
  void takeCollectionsPageHandoff().then((handoff) => {
    if (!handoff) return
    checkTab(header, 'collections')
    if (handoff.collectionToEdit) {
      openCollectionEditor(page, handoff.collectionToEdit)
    }
  })
}

export function collectionsPageHeader(wrapper: Element): boolean {
  const header = wrapper.querySelector(
    '.ytd-page-manager #header #page-header-container',
  )
  if (!header) return false

  const existingHeader = header.querySelector(
    '.ytr-channel-collections__header',
  )
  if (existingHeader) {
    checkTab(existingHeader, 'channels')
    applyHandoff(wrapper, existingHeader)

    return true
  }

  const headerWrapper = document.createElement('div')
  headerWrapper.classList.add('ytr-channel-collections__header')
  header.appendChild(headerWrapper)

  const headerTabs = createTabs({
    name: 'channel-collection-tabs',
    options: [
      {
        label: 'Channels',
        value: 'channels',
        checked: true,
      },
      {
        label: 'Collections',
        value: 'collections',
      },
    ],
  })
  headerWrapper.appendChild(headerTabs)

  headerWrapper.appendChild(createAddSection())
  applyHandoff(wrapper, headerWrapper)

  return true
}
