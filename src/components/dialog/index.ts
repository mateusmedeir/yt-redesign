import { icons } from '../../utils/assets'
import { uniqueDomId } from '../../utils/dom-id'
import { createHtmlElement } from '../../utils/dom'
import { createButton } from '../button'

export interface DialogOptions {
  title?: string
  content: HTMLElement
  isOpen?: boolean
  headerActions?: HTMLElement[]
  footerActions?: HTMLElement[]
  size?: 'regular' | 'compact'
  onClose?: () => void
  signal?: AbortSignal
}

function createDialogHeader(
  dialog: HTMLDialogElement,
  title: string,
  headerActions: HTMLElement[],
): HTMLElement {
  const dialogTitle = createHtmlElement('h3', 'ytr-dialog__title')
  dialogTitle.id = uniqueDomId('dialog-title')
  dialogTitle.textContent = title
  if (title) dialog.setAttribute('aria-labelledby', dialogTitle.id)

  const dialogCloseButton = createButton({
    icon: icons.x(),
    ariaLabel: 'Close',
    title: 'Close',
    variant: 'ghost',
    size: 'icon',
    className: 'ytr-dialog__close-button',
    onclick: () => dialog.close(),
  })

  return createHtmlElement(
    'div',
    'ytr-dialog__header',
    createHtmlElement(
      'div',
      'ytr-dialog__wrapper',
      dialogTitle,
      createHtmlElement(
        'div',
        'ytr-dialog__header-actions',
        ...headerActions,
        dialogCloseButton,
      ),
    ),
    createHtmlElement('hr', 'ytr-dialog__divider'),
  )
}

function createDialogFooter(footerActions: HTMLElement[]): HTMLElement {
  return createHtmlElement(
    'div',
    'ytr-dialog__footer',
    createHtmlElement('hr', 'ytr-dialog__divider'),
    createHtmlElement(
      'div',
      'ytr-dialog__wrapper',
      createHtmlElement('div', 'ytr-dialog__buttons', ...footerActions),
    ),
  )
}

export function createDialog({
  title = '',
  content,
  isOpen = false,
  headerActions = [],
  footerActions = [],
  size = 'regular',
  onClose,
  signal,
}: DialogOptions): HTMLDialogElement {
  const dialog = createHtmlElement('dialog', 'ytr-dialog')
  dialog.classList.toggle('ytr-dialog--compact', size === 'compact')

  let pressedOnBackdrop = false
  dialog.addEventListener('pointerdown', (event) => {
    pressedOnBackdrop = event.target === dialog
  })
  dialog.addEventListener('pointerup', (event) => {
    if (event.target !== dialog) pressedOnBackdrop = false
  })
  dialog.addEventListener('close', () => {
    pressedOnBackdrop = false
  })
  dialog.addEventListener('click', (event) => {
    const wholePressOnBackdrop = pressedOnBackdrop
    pressedOnBackdrop = false
    if (!wholePressOnBackdrop || event.target !== dialog) return
    const popupOpen = dialog.querySelector(
      '[aria-haspopup][aria-expanded="true"]',
    )
    if (!popupOpen) dialog.close()
  })

  const dialogWrapper = createHtmlElement(
    'div',
    'ytr-dialog-wrapper',
    createDialogHeader(dialog, title, headerActions),
    createHtmlElement(
      'div',
      'ytr-dialog__content',
      createHtmlElement('div', 'ytr-dialog__wrapper', content),
    ),
  )
  dialog.appendChild(dialogWrapper)

  if (footerActions.length > 0)
    dialogWrapper.appendChild(createDialogFooter(footerActions))

  if (!dialog.querySelector('[autofocus]'))
    dialog
      .querySelector('.ytr-dialog__close-button')!
      .setAttribute('autofocus', '')

  if (onClose) dialog.addEventListener('close', onClose)

  if (signal?.aborted) return dialog

  if (signal) {
    const teardown = () => {
      if (dialog.open) dialog.close()
      dialog.remove()
    }
    signal.addEventListener('abort', teardown, { once: true })
    dialog.addEventListener('close', () => {
      if (!dialog.isConnected) signal.removeEventListener('abort', teardown)
    })
  }

  document.body.appendChild(dialog)
  if (isOpen) dialog.showModal()
  return dialog
}
