import { icons } from '../../utils/assets'

const ACCIDENTAL_CONFIRM_WINDOW_MS = 500

export function createDeleteButton(onConfirmed: () => void): {
  button: HTMLButtonElement
  announcement: HTMLSpanElement
  disarm: () => void
} {
  const button = document.createElement('button')
  button.type = 'button'
  button.classList.add('button', 'ytr-collections__delete')

  const icon = document.createElement('img')
  icon.src = icons.delete()
  icon.alt = ''
  button.appendChild(icon)

  const announcement = document.createElement('span')
  announcement.classList.add('ytr-collections__delete-announcement')
  announcement.setAttribute('role', 'status')
  announcement.setAttribute('aria-live', 'polite')

  let armedAt = 0

  const setArmed = (armed: boolean) => {
    const label = armed ? 'Click again to delete' : 'Delete collection'
    button.setAttribute('aria-label', label)
    button.title = label
    button.toggleAttribute('data-ytr-armed', armed)
    announcement.textContent = armed ? label : ''
  }
  setArmed(false)

  const disarm = () => setArmed(false)

  button.onclick = () => {
    if (!button.hasAttribute('data-ytr-armed')) {
      armedAt = performance.now()
      setArmed(true)
    } else if (performance.now() - armedAt >= ACCIDENTAL_CONFIRM_WINDOW_MS) {
      onConfirmed()
    }
  }
  button.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.repeat) event.preventDefault()
  })
  button.addEventListener('blur', disarm)

  return { button, announcement, disarm }
}
