import { createButton } from '../../components/button'
import { createDialog } from '../../components/dialog'
import { translate, translateNodes } from '../../i18n'
import { icons } from '../../utils/assets'
import { createHtmlElement } from '../../utils/dom'
import { createDomId } from '../../utils/dom-id'

function openDeleteConfirmation(
  collectionName: string,
  trigger: HTMLButtonElement,
  onConfirmed: () => void,
  signal?: AbortSignal,
): void {
  if (signal?.aborted) return

  const name = document.createElement('strong')
  name.textContent = collectionName
  const message = createHtmlElement(
    'p',
    'ytr-collections__delete-message',
    ...translateNodes('deleteCollectionConfirm', { name }),
  )

  message.id = createDomId('delete-message')

  const confirmation = createDialog({
    title: translate('deleteCollection'),
    content: message,
    size: 'compact',
    footerActions: [
      createButton({
        text: translate('cancel'),
        variant: 'default',
        autofocus: true,
        onclick: () => confirmation.close(),
      }),
      createButton({
        text: translate('delete'),
        variant: 'accent',
        onclick: () => {
          confirmation.close('confirm')
          onConfirmed()
        },
      }),
    ],
    onClose: () => {
      confirmation.remove()
      if (confirmation.returnValue !== 'confirm' && !signal?.aborted)
        trigger.focus()
    },
    signal,
  })
  confirmation.setAttribute('aria-describedby', message.id)
  confirmation.showModal()
}

export function createDeleteButton(
  collectionName: string,
  onConfirmed: () => void,
  signal?: AbortSignal,
): HTMLButtonElement {
  const button = createButton({
    icon: icons.delete(),
    ariaLabel: translate('deleteCollection'),
    title: translate('deleteCollection'),
    variant: 'ghost',
    size: 'icon',
    className: 'ytr-collections__delete',
    onclick: () =>
      openDeleteConfirmation(collectionName, button, onConfirmed, signal),
  })

  return button
}
