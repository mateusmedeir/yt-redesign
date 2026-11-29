import { createButton } from '../../components/button'
import { createDialog } from '../../components/dialog'
import { icons } from '../../utils/assets'

function openDeleteConfirmation(
  collectionName: string,
  trigger: HTMLButtonElement,
  onConfirmed: () => void,
): void {
  const message = document.createElement('p')
  message.classList.add('ytr-collections__delete-message')
  const name = document.createElement('strong')
  name.textContent = collectionName
  message.append(
    'Are you sure you want to delete the collection ',
    name,
    "? This can't be undone.",
  )

  let confirmed = false
  const confirmation = createDialog({
    title: 'Delete collection',
    content: message,
    submitText: 'Delete',
    initialFocus: 'cancel',
    size: 'compact',
    onSubmit: () => {
      confirmed = true
      return onConfirmed
    },
  })
  confirmation.addEventListener('close', () => {
    confirmation.remove()
    if (!confirmed) trigger.focus()
  })
  confirmation.showModal()
}

export function createDeleteButton(
  collectionName: string,
  onConfirmed: () => void,
): HTMLButtonElement {
  const button = createButton({
    icon: icons.delete(),
    ariaLabel: 'Delete collection',
    title: 'Delete collection',
    variant: 'ghost',
    size: 'icon',
    className: 'ytr-collections__delete',
    onclick: () =>
      openDeleteConfirmation(collectionName, button, onConfirmed),
  })

  return button
}
