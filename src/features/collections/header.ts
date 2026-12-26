import { createButton } from '../../components/button'
import { createDialog } from '../../components/dialog'
import { createTabs, selectTab } from '../../components/tabs'
import { takeCollectionsPageHandoff } from '../../storage/handoff'
import { icons } from '../../utils/assets'
import { queryOwn } from '../../utils/dom'
import { PROBE, q } from '../../youtube/selectors'
import { createCollectionForm } from './form'
import { openCollectionEditor, upsertCollectionCallback } from './list'
import { collectionsState, saveCollections } from './state'

function createAddButton(dialog: HTMLDialogElement): HTMLButtonElement {
  return createButton({
    text: 'Create Collection',
    className: 'ytr-collections__add-button',
    icon: icons.collections(),
    textSize: 'small',
    onclick: () => {
      dialog.showModal()
    },
  })
}

function createAddDialog(signal?: AbortSignal): HTMLDialogElement {
  const form = createCollectionForm({
    intent: 'create',
    onSubmit: ({ name, channels }) => {
      saveCollections({ ...collectionsState.collections, [name]: channels })
      upsertCollectionCallback()
      dialog.close()
    },
    signal,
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
    onClose: () => form.reset(),
    signal,
  })
  return dialog
}

function createAddSection(signal?: AbortSignal): HTMLDivElement {
  const addWrapper = document.createElement('div')
  addWrapper.classList.add('yt-collections__add-wrapper')

  const dialog = createAddDialog(signal)

  const button = createAddButton(dialog)
  addWrapper.appendChild(button)

  return addWrapper
}

function checkTab(header: Element, tab: 'channels' | 'collections'): void {
  selectTab(header, tab)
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

export function collectionsPageHeader(
  wrapper: Element,
  signal?: AbortSignal,
): boolean {
  if (signal?.aborted) return false

  const header = q('collections.headerContainer', wrapper, PROBE)
  if (!header) return false

  const existingHeader = queryOwn('ytr-channel-collections__header', header)
  if (existingHeader) {
    checkTab(existingHeader, 'channels')
    applyHandoff(wrapper, existingHeader)

    return true
  }

  const headerWrapper = document.createElement('div')
  headerWrapper.classList.add('ytr-channel-collections__header')
  header.appendChild(headerWrapper)
  signal?.addEventListener('abort', () => headerWrapper.remove(), {
    once: true,
  })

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

  headerWrapper.appendChild(createAddSection(signal))
  applyHandoff(wrapper, headerWrapper)

  return true
}
