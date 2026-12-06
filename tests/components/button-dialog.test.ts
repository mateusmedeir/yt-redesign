import { describe, expect, it } from 'vitest'

import { createButton } from '../../src/components/button'
import { createDialog } from '../../src/components/dialog'
import { createFormContent } from '../../src/components/form'
import { createInput } from '../../src/components/input'
import { createMultSelect } from '../../src/components/mult-select'

const namedIconButton = {
  size: 'icon',
  icon: 'x.svg',
  ariaLabel: 'Close',
} as const

export const rejectedByTheTypeChecker = () => [
  // @ts-expect-error icon button without ariaLabel
  createButton({ size: 'icon', icon: 'x.svg' }),
  // @ts-expect-error icon button without icon
  createButton({ size: 'icon', ariaLabel: 'Close' }),
  // @ts-expect-error icon button with text
  createButton({ ...namedIconButton, text: 'Close' }),
  // @ts-expect-error icon button with textSize
  createButton({ ...namedIconButton, textSize: 'small' }),
  // @ts-expect-error text button with size icon
  createButton({ text: 'Close', size: 'icon' }),
]

function createFormDialog(headerAction: HTMLButtonElement | null = null) {
  return createDialog({
    title: 'Manage',
    content: createFormContent([
      createInput({ label: 'Name', name: 'collection-name' }),
      createMultSelect('Channels', 'collection-channels', 'Search', [
        { label: 'Channel A', value: 'Channel A', checked: true },
      ]),
    ]),
    onSubmit: () => {},
    submitText: 'Save',
    headerAction,
  })
}

describe('buttons and dialogs', () => {
  it.each(['button', 'submit'] as const)(
    'assigns type="%s" to the button element',
    (type) => {
      expect(createButton({ text: 'Go', type }).getAttribute('type')).toBe(type)
    },
  )

  it('builds an icon button out of a decorative image and no text', () => {
    const button = createButton({ ...namedIconButton, variant: 'ghost' })

    expect(button.type).toBe('button')
    expect(button.getAttribute('variant')).toBe('ghost')
    expect(button.getAttribute('size')).toBe('icon')
    expect(button.getAttribute('aria-label')).toBe('Close')
    expect(button.hasAttribute('title')).toBe(false)
    expect(button.hasAttribute('text-size')).toBe(false)
    expect(button.textContent).toBe('')
    expect(Array.from(button.children, (child) => child.outerHTML)).toEqual([
      '<img class="ytr-button__icon" data-color="white" src="x.svg" alt="">',
    ])
  })

  it('sets the title and icon colour of an icon button when given', () => {
    const button = createButton({
      ...namedIconButton,
      title: 'Close the panel',
      iconColor: 'black',
    })

    expect(button.title).toBe('Close the panel')
    expect(button.querySelector('img')!.getAttribute('data-color')).toBe(
      'black',
    )
  })

  it('runs the click handler of an icon button with the default prevented', () => {
    const defaultsPrevented: boolean[] = []
    const button = createButton({
      ...namedIconButton,
      onclick: (event) => defaultsPrevented.push(event.defaultPrevented),
    })

    button.querySelector('img')!.click()

    expect(defaultsPrevented).toEqual([true])
  })

  it('treats the icon of a text button as decoration and keeps its text', () => {
    const button = createButton({ text: 'Manage', icon: 'manage.svg' })

    expect(button.querySelector('img')!.getAttribute('alt')).toBe('')
    expect(button.querySelector('.ytr-button__text')!.textContent).toBe(
      'Manage',
    )
    expect(button.getAttribute('size')).toBe('medium')
    expect(button.getAttribute('text-size')).toBe('medium')
    expect(button.hasAttribute('aria-label')).toBe(false)
  })

  it('makes Submit the button that Enter presses in a modal form', () => {
    const form = createFormDialog().querySelector('form')!

    const defaultButton = Array.from(form.querySelectorAll('button')).find(
      (button) => button.type === 'submit',
    )

    expect(defaultButton?.textContent).toBe('Save')
  })

  it('places the header action next to the close button, which keeps the initial focus', () => {
    const extra = createButton({ text: 'Extra' })

    const dialog = createFormDialog(extra)

    const close = dialog.querySelector<HTMLButtonElement>(
      '.ytr-dialog__close-button',
    )!
    expect(
      Array.from(
        dialog.querySelector('.ytr-dialog__header-actions')!.children,
      ),
    ).toEqual([extra, close])
    expect(close.hasAttribute('autofocus')).toBe(true)
    expect(extra.hasAttribute('autofocus')).toBe(false)
  })

  it('moves the initial focus to Cancel alone when asked', () => {
    const dialog = createDialog({
      content: document.createElement('p'),
      onSubmit: () => {},
      initialFocus: 'cancel',
    })

    expect(
      Array.from(
        dialog.querySelectorAll('[autofocus]'),
        (element) => element.textContent,
      ),
    ).toEqual(['Cancel'])
  })

  it('names the close button and treats its icon as decoration', () => {
    const close = createFormDialog().querySelector(
      '.ytr-dialog__close-button',
    )!

    expect(close.getAttribute('aria-label')).toBe('Close')
    expect(close.getAttribute('title')).toBe('Close')
    expect(close.getAttribute('variant')).toBe('ghost')
    expect(close.getAttribute('size')).toBe('icon')
    expect(close.querySelector('img')!.getAttribute('alt')).toBe('')
  })

  it.each(['.ytr-input-wrapper:not(.ytr-mult-select-wrapper)', '.ytr-mult-select-wrapper'])(
    'ties each label to the input of its own dialog (%s)',
    (wrapperSelector) => {
      const dialogs = [createFormDialog(), createFormDialog()]

      for (const dialog of dialogs) {
        const wrapper = dialog.querySelector(wrapperSelector)!
        const label = wrapper.querySelector('label')!

        expect(label.htmlFor).toMatch(/^ytr-/)
        expect(document.getElementById(label.htmlFor)).toBe(
          wrapper.querySelector('input[type="text"]'),
        )
      }
    },
  )

  it('keeps the dialog open with the typed values when onSubmit returns false', () => {
    const dialog = createDialog({
      content: createFormContent([
        createInput({ label: 'Name', name: 'collection-name' }),
      ]),
      onSubmit: () => false,
    })
    dialog.showModal()
    const input = dialog.querySelector('input')!
    input.value = 'Typed'

    dialog.querySelector('form')!.requestSubmit()

    expect(dialog.open).toBe(true)
    expect(input.value).toBe('Typed')
  })

  it('closes the dialog and runs the callback returned by onSubmit', () => {
    const dialog = createDialog({
      content: document.createElement('p'),
      onSubmit: () => () => {
        document.body.dataset.afterClose = String(dialog.open)
      },
    })
    dialog.showModal()

    dialog.querySelector('form')!.requestSubmit()

    expect(dialog.open).toBe(false)
    expect(document.body.dataset.afterClose).toBe('false')
  })

  it('does not call onSubmit while the validation fails', () => {
    let submitted = false
    const dialog = createDialog({
      content: document.createElement('p'),
      onSubmit: () => {
        submitted = true
      },
      bindValidation: () => ({ validate: () => false }),
    })
    dialog.showModal()

    dialog.querySelector('form')!.requestSubmit()

    expect(submitted).toBe(false)
    expect(dialog.open).toBe(true)
  })
})
