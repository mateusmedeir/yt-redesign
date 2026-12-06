import { createButton } from '../../components/button'
import { createDialog } from '../../components/dialog'
import { createTabs } from '../../components/tabs'
import { takeCollectionsPageHandoff } from '../../storage/handoff'
import { icons } from '../../utils/assets'
import { createCollectionForm } from './form'
import { openCollectionEditor, upsertCollectionCallback } from './list'
import { collectionsState, saveCollections } from './state'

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

function createAddDialog(): HTMLDialogElement {
  const form = createCollectionForm({
    intent: 'create',
    onSubmit: ({ name, channels }) => {
      saveCollections({ ...collectionsState.collections, [name]: channels })
      upsertCollectionCallback()
      dialog.close()
    },
  })

  const dialog = createDialog({
    title: 'Create Collection',
    content: form,
    footerActions: [
      createButton({
        text: 'Cancel',
        variant: 'default',
        onclick: () => dialog.close(),
      }),
      createButton({
        text: 'Create Collection',
        variant: 'accent',
        type: 'submit',
        form: form.id,
      }),
    ],
  })
  dialog.addEventListener('close', () => form.reset())
  return dialog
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
