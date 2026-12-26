import { createButton } from '../../components/button'
import { createDialog } from '../../components/dialog'
import { icons } from '../../utils/assets'
import { createHtmlElement } from '../../utils/dom'
import { uniqueDomId } from '../../utils/dom-id'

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
    'Are you sure you want to delete the collection ',
    name,
    "? This can't be undone.",
  )

  message.id = uniqueDomId('delete-message')

  const confirmation = createDialog({
    title: 'Delete collection',
    content: message,
    size: 'compact',
    footerActions: [
      createButton({
        text: 'Cancel',
        variant: 'default',
        autofocus: true,
        onclick: () => confirmation.close(),
      }),
      createButton({
        text: 'Delete',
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
    ariaLabel: 'Delete collection',
    title: 'Delete collection',
    variant: 'ghost',
    size: 'icon',
    className: 'ytr-collections__delete',
    onclick: () =>
      openDeleteConfirmation(collectionName, button, onConfirmed, signal),
  })

  return button
}
