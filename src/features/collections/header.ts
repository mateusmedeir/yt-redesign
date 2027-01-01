import { createButton } from '../../components/button'
import { createDialog } from '../../components/dialog'
import { createTabs, selectTab } from '../../components/tabs'
import { translate } from '../../i18n'
import { takeCollectionsPageHandoff } from '../../storage/handoff'
import { icons } from '../../utils/assets'
import { createHtmlElement, queryOwn } from '../../utils/dom'
import { PROBE, q } from '../../youtube/selectors'
import { createCollectionForm } from './form'
import { openCollectionEditor, refreshCollections } from './list'
import { collectionsState, saveCollections } from './state'

function createAddButton(dialog: HTMLDialogElement): HTMLButtonElement {
  return createButton({
    text: translate('createCollection'),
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
      refreshCollections()
      dialog.close()
    },
    signal,
  })

  const dialog = createDialog({
    title: translate('createCollection'),
    content: form,
    footerActions: [
      createButton({
        text: translate('cancel'),
        variant: 'default',
        onclick: () => dialog.close(),
      }),
      createButton({
        text: translate('createCollection'),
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
  const dialog = createAddDialog(signal)

  return createHtmlElement(
    'div',
    'yt-collections__add-wrapper',
    createAddButton(dialog),
  )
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

export function mountCollectionsHeader(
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

  const headerWrapper = createHtmlElement(
    'div',
    'ytr-channel-collections__header',
  )
  header.appendChild(headerWrapper)
  signal?.addEventListener('abort', () => headerWrapper.remove(), {
    once: true,
  })

  const headerTabs = createTabs({
    name: 'channel-collection-tabs',
    options: [
      {
        label: translate('channels'),
        value: 'channels',
        checked: true,
      },
      {
        label: translate('collections'),
        value: 'collections',
      },
    ],
  })
  headerWrapper.appendChild(headerTabs)

  headerWrapper.appendChild(createAddSection(signal))
  applyHandoff(wrapper, headerWrapper)

  return true
}
