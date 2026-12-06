import { icons } from '../../utils/assets'
import { uniqueDomId } from '../../utils/dom-id'
import { createButton } from '../button'

export interface DialogOptions {
  title?: string
  content: HTMLElement
  isOpen?: boolean
  headerAction?: HTMLButtonElement | null
  actions?: HTMLElement[]
  size?: 'regular' | 'compact'
}

export function createDialog({
  title = '',
  content,
  isOpen = false,
  headerAction = null,
  actions = [],
  size = 'regular',
}: DialogOptions): HTMLDialogElement {
  const dialog = document.createElement('dialog')
  dialog.classList.add('ytr-dialog')
  dialog.classList.toggle('ytr-dialog--compact', size === 'compact')

  dialog.addEventListener('click', (event) => {
    const listOpen = dialog.querySelector(
      '[aria-haspopup][aria-expanded="true"]',
    )
    if (event.target === dialog && !listOpen) dialog.close()
  })

  const dialogWrapper = document.createElement('div')
  dialogWrapper.classList.add('ytr-dialog-wrapper')
  dialog.appendChild(dialogWrapper)

  const dialogHeader = document.createElement('div')
  dialogHeader.classList.add('ytr-dialog__header')
  dialogWrapper.appendChild(dialogHeader)

  const dialogHeaderWrapper = document.createElement('div')
  dialogHeaderWrapper.classList.add('ytr-dialog__wrapper')
  dialogHeader.appendChild(dialogHeaderWrapper)

  const dialogTitle = document.createElement('h3')
  dialogTitle.classList.add('ytr-dialog__title')
  dialogTitle.id = uniqueDomId('dialog-title')
  dialogTitle.textContent = title
  dialogHeaderWrapper.appendChild(dialogTitle)
  dialog.setAttribute('aria-labelledby', dialogTitle.id)

  const dialogHeaderActions = document.createElement('div')
  dialogHeaderActions.classList.add('ytr-dialog__header-actions')
  dialogHeaderWrapper.appendChild(dialogHeaderActions)

  if (headerAction) dialogHeaderActions.appendChild(headerAction)

  const dialogCloseButton = createButton({
    icon: icons.x(),
    ariaLabel: 'Close',
    title: 'Close',
    variant: 'ghost',
    size: 'icon',
    className: 'ytr-dialog__close-button',
    onclick: () => dialog.close(),
  })
  dialogHeaderActions.appendChild(dialogCloseButton)

  const dialogHeaderDivider = document.createElement('hr')
  dialogHeaderDivider.classList.add('ytr-dialog__divider')
  dialogHeader.appendChild(dialogHeaderDivider)

  const dialogContent = document.createElement('div')
  dialogContent.classList.add('ytr-dialog__content')
  dialogWrapper.appendChild(dialogContent)

  const dialogContentWrapper = document.createElement('div')
  dialogContentWrapper.classList.add('ytr-dialog__wrapper')
  dialogContent.appendChild(dialogContentWrapper)

  dialogContentWrapper.appendChild(content)

  if (actions.length > 0) {
    const dialogFooter = document.createElement('div')
    dialogFooter.classList.add('ytr-dialog__footer')
    dialogWrapper.appendChild(dialogFooter)

    const dialogFooterDivider = document.createElement('hr')
    dialogFooterDivider.classList.add('ytr-dialog__divider')
    dialogFooter.appendChild(dialogFooterDivider)

    const dialogFooterWrapper = document.createElement('div')
    dialogFooterWrapper.classList.add('ytr-dialog__wrapper')
    dialogFooter.appendChild(dialogFooterWrapper)

    const dialogFooterButtons = document.createElement('div')
    dialogFooterButtons.classList.add('ytr-dialog__buttons')
    dialogFooterWrapper.appendChild(dialogFooterButtons)

    dialogFooterButtons.append(...actions)
  }

  if (!dialog.querySelector('[autofocus]'))
    dialogCloseButton.setAttribute('autofocus', '')

  document.body.appendChild(dialog)
  if (isOpen) dialog.showModal()
  return dialog
}
