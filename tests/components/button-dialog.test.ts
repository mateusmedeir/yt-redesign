import { describe, expect, it } from 'vitest'

import { createButton } from '../../src/components/button'
import { createDialog } from '../../src/components/dialog'
import { createFormContent } from '../../src/components/form'
import { createInput } from '../../src/components/input'
import { createMultSelect } from '../../src/components/mult-select'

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
    expect(extra.classList).toContain('ytr-dialog__icon-button')
    expect(close.classList).toContain('ytr-dialog__icon-button')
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
})
