import { icons } from '../../utils/assets'
import { uniqueDomId } from '../../utils/dom-id'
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
  const dialogHeader = document.createElement('div')
  dialogHeader.classList.add('ytr-dialog__header')

  const dialogHeaderWrapper = document.createElement('div')
  dialogHeaderWrapper.classList.add('ytr-dialog__wrapper')
  dialogHeader.appendChild(dialogHeaderWrapper)

  const dialogTitle = document.createElement('h3')
  dialogTitle.classList.add('ytr-dialog__title')
  dialogTitle.id = uniqueDomId('dialog-title')
  dialogTitle.textContent = title
  dialogHeaderWrapper.appendChild(dialogTitle)
  if (title) dialog.setAttribute('aria-labelledby', dialogTitle.id)

  const dialogHeaderActions = document.createElement('div')
  dialogHeaderActions.classList.add('ytr-dialog__header-actions')
  dialogHeaderWrapper.appendChild(dialogHeaderActions)

  const dialogCloseButton = createButton({
    icon: icons.x(),
    ariaLabel: 'Close',
    title: 'Close',
    variant: 'ghost',
    size: 'icon',
    className: 'ytr-dialog__close-button',
    onclick: () => dialog.close(),
  })
  dialogHeaderActions.append(...headerActions, dialogCloseButton)

  const dialogHeaderDivider = document.createElement('hr')
  dialogHeaderDivider.classList.add('ytr-dialog__divider')
  dialogHeader.appendChild(dialogHeaderDivider)

  return dialogHeader
}

function createDialogFooter(footerActions: HTMLElement[]): HTMLElement {
  const dialogFooter = document.createElement('div')
  dialogFooter.classList.add('ytr-dialog__footer')

  const dialogFooterDivider = document.createElement('hr')
  dialogFooterDivider.classList.add('ytr-dialog__divider')
  dialogFooter.appendChild(dialogFooterDivider)

  const dialogFooterWrapper = document.createElement('div')
  dialogFooterWrapper.classList.add('ytr-dialog__wrapper')
  dialogFooter.appendChild(dialogFooterWrapper)

  const dialogFooterButtons = document.createElement('div')
  dialogFooterButtons.classList.add('ytr-dialog__buttons')
  dialogFooterWrapper.appendChild(dialogFooterButtons)

  dialogFooterButtons.append(...footerActions)

  return dialogFooter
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
  const dialog = document.createElement('dialog')
  dialog.classList.add('ytr-dialog')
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

  const dialogWrapper = document.createElement('div')
  dialogWrapper.classList.add('ytr-dialog-wrapper')
  dialog.appendChild(dialogWrapper)

  dialogWrapper.appendChild(createDialogHeader(dialog, title, headerActions))

  const dialogContent = document.createElement('div')
  dialogContent.classList.add('ytr-dialog__content')
  dialogWrapper.appendChild(dialogContent)

  const dialogContentWrapper = document.createElement('div')
  dialogContentWrapper.classList.add('ytr-dialog__wrapper')
  dialogContent.appendChild(dialogContentWrapper)

  dialogContentWrapper.appendChild(content)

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
