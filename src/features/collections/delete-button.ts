import { icons } from '../../utils/assets'

export function createDeleteButton(onConfirmed: () => void): {
  button: HTMLButtonElement
  disarm: () => void
} {
  const button = document.createElement('button')
  button.type = 'button'
  button.classList.add('button', 'yt-collections__delete')

  const icon = document.createElement('img')
  icon.src = icons.delete()
  icon.alt = ''
  button.appendChild(icon)

  const setArmed = (armed: boolean) => {
    const label = armed ? 'Click again to delete' : 'Delete collection'
    button.setAttribute('aria-label', label)
    button.title = label
    button.toggleAttribute('data-ytr-armed', armed)
  }
  setArmed(false)

  button.onclick = () => {
    if (button.hasAttribute('data-ytr-armed')) onConfirmed()
    else setArmed(true)
  }

  return { button, disarm: () => setArmed(false) }
}
