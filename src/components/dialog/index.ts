import { icons } from '../../utils/assets'
import { createButton } from '../button'

export interface DialogOptions {
  title?: string
  content: HTMLElement
  isOpen?: boolean
  onSubmit?: ((event: SubmitEvent) => void | (() => void)) | null
  submitText?: string
  headerAction?: HTMLButtonElement | null
  initialFocus?: 'close' | 'cancel'
  size?: 'regular' | 'compact'
  validateForm?: ((form: HTMLElement) => boolean) | null
}

export function createDialog({
  title = '',
  content,
  isOpen = false,
  onSubmit = null,
  submitText = 'Submit',
  headerAction = null,
  initialFocus = 'close',
  size = 'regular',
  validateForm = null,
}: DialogOptions): HTMLDialogElement {
  const dialog = document.createElement('dialog')
  dialog.classList.add('ytr-dialog')
  dialog.classList.toggle('ytr-dialog--compact', size === 'compact')

  dialog.onclick = (event) => {
    if (event.target === dialog) {
      if (
        dialog.querySelectorAll(
          '.ytr-mult-select[active="true"], .ytr-select[active="true"]',
        ).length == 0
      )
        dialog.close()
    }
  }

  const dialogWrapper = document.createElement(onSubmit ? 'form' : 'div')
  if (onSubmit) {
    dialogWrapper.onsubmit = (event: Event) => {
      event.preventDefault()
      const afterClose = onSubmit(event as SubmitEvent)
      dialog.close()
      afterClose?.()
    }
  }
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
  dialogTitle.textContent = title
  dialogHeaderWrapper.appendChild(dialogTitle)

  const dialogHeaderActions = document.createElement('div')
  dialogHeaderActions.classList.add('ytr-dialog__header-actions')
  dialogHeaderWrapper.appendChild(dialogHeaderActions)

  if (headerAction) {
    headerAction.classList.add('ytr-dialog__icon-button')
    dialogHeaderActions.appendChild(headerAction)
  }

  const dialogCloseButton = document.createElement('button')
  dialogCloseButton.classList.add('button')
  dialogCloseButton.classList.add('ytr-dialog__icon-button')
  dialogCloseButton.classList.add('ytr-dialog__close-button')
  dialogCloseButton.toggleAttribute('autofocus', initialFocus === 'close')
  dialogCloseButton.type = 'button'
  dialogCloseButton.setAttribute('aria-label', 'Close')
  dialogCloseButton.title = 'Close'
  dialogCloseButton.onclick = (event) => {
    event.preventDefault()
    dialog.close()
  }
  dialogHeaderActions.appendChild(dialogCloseButton)

  const closeIcon = document.createElement('img')
  closeIcon.src = icons.x()
  closeIcon.alt = ''
  closeIcon.classList.add('ytr-dialog__close-icon')
  dialogCloseButton.appendChild(closeIcon)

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

  if (onSubmit) {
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

    const dialogFooterButtonCancel = createButton({
      text: 'Cancel',
      variant: 'default',
      type: 'button',
      onclick: () => {
        dialog.close()
      },
    })
    dialogFooterButtonCancel.toggleAttribute(
      'autofocus',
      initialFocus === 'cancel',
    )
    dialogFooterButtons.appendChild(dialogFooterButtonCancel)

    const dialogFooterButtonSubmit = createButton({
      text: submitText,
      variant: 'accent',
      type: 'submit',
      form: dialogWrapper,
      validateForm,
    })
    dialogFooterButtons.appendChild(dialogFooterButtonSubmit)
  }

  if (onSubmit)
    dialog.addEventListener('close', () => {
      // A form whenever `onSubmit` is set.
      ;(dialogWrapper as HTMLFormElement).reset()
      content.dispatchEvent(new Event('reset'))
    })

  document.body.appendChild(dialog)
  if (isOpen) dialog.showModal()
  return dialog
}
