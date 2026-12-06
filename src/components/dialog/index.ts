import { icons } from '../../utils/assets'
import { createButton } from '../button'
import type { FormValidator } from '../form/validation'

export interface DialogOptions {
  title?: string
  content: HTMLElement
  isOpen?: boolean
  onSubmit?: ((event: SubmitEvent) => void | false | (() => void)) | null
  submitText?: string
  headerAction?: HTMLButtonElement | null
  initialFocus?: 'close' | 'cancel'
  size?: 'regular' | 'compact'
  bindValidation?: ((form: HTMLFormElement) => FormValidator) | null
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
  bindValidation = null,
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
    const validator = bindValidation?.(dialogWrapper as HTMLFormElement)
    dialogWrapper.onsubmit = (event: Event) => {
      event.preventDefault()
      if (validator && !validator.validate()) return
      const afterClose = onSubmit(event as SubmitEvent)
      if (afterClose === false) return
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
  dialogCloseButton.toggleAttribute('autofocus', initialFocus === 'close')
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
