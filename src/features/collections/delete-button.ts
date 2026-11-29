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
  const button = document.createElement('button')
  button.type = 'button'
  button.classList.add('button', 'ytr-collections__delete')
  button.setAttribute('aria-label', 'Delete collection')
  button.title = 'Delete collection'
  button.onclick = () =>
    openDeleteConfirmation(collectionName, button, onConfirmed)

  const icon = document.createElement('img')
  icon.src = icons.delete()
  icon.alt = ''
  button.appendChild(icon)

  return button
}
