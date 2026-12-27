import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'

import { createButton } from '../../src/components/button'
import { createDialog } from '../../src/components/dialog'
import { createForm } from '../../src/components/form'
import { createInput } from '../../src/components/input'
import { createMultSelect } from '../../src/components/mult-select'
import { createSelect } from '../../src/components/select'

const namedIconButton = {
  size: 'icon',
  icon: 'x.svg',
  ariaLabel: 'Close',
} as const

export function rejectedByTheTypeChecker() {
  return [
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
}

function clickBackdrop(dialog: HTMLDialogElement) {
  dialog.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  dialog.click()
}

function createFormDialog(headerActions: HTMLElement[] = []) {
  const form = createForm({
    fields: [
      createInput({ label: 'Name', name: 'collection-name' }),
      createMultSelect('Channels', 'collection-channels', 'Search', [
        { label: 'Channel A', value: 'Channel A', checked: true },
      ]),
    ],
    schema: v.object({}),
    onSubmit: () => {},
  })
  return createDialog({
    title: 'Manage',
    content: form,
    headerActions,
    footerActions: [
      createButton({ text: 'Cancel', variant: 'default' }),
      createButton({
        text: 'Save',
        variant: 'accent',
        type: 'submit',
        form: form.id,
      }),
    ],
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
      '<img class="ytr-button__icon" src="x.svg" alt="" data-color="white">',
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
    const dialog = createFormDialog()
    const form = dialog.querySelector('form')!

    const defaultButton = Array.from(form.elements).find(
      (element) => element instanceof HTMLButtonElement && element.type === 'submit',
    )

    expect(defaultButton?.textContent).toBe('Save')
    expect(defaultButton?.closest('form')).toBeNull()
  })

  it('submits the form of its id from a submit button outside the form', () => {
    const dialog = createFormDialog()
    dialog.showModal()
    let submitted = 0
    dialog.querySelector('form')!.addEventListener('submit', () => submitted++)

    Array.from(dialog.querySelectorAll('button'))
      .find((button) => button.textContent === 'Save')!
      .click()

    expect(submitted).toBe(1)
  })

  it('places the header action next to the close button, which keeps the initial focus', () => {
    const extra = createButton({ text: 'Extra' })

    const dialog = createFormDialog([extra])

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

  it('keeps the initial focus on Close unless an action asks for it', () => {
    const plain = createDialog({ content: document.createElement('p') })
    const asked = createDialog({
      content: document.createElement('p'),
      footerActions: [createButton({ text: 'Cancel', autofocus: true })],
    })

    const autofocused = (dialog: HTMLElement) =>
      Array.from(
        dialog.querySelectorAll('[autofocus]'),
        (element) => element.getAttribute('aria-label') ?? element.textContent,
      )
    expect(autofocused(plain)).toEqual(['Close'])
    expect(autofocused(asked)).toEqual(['Cancel'])
  })

  it('names the close button in the page language', () => {
    document.documentElement.lang = 'pt-BR'

    const close = createDialog({
      content: document.createElement('p'),
    }).querySelector('.ytr-dialog__close-button')!

    expect([close.getAttribute('aria-label'), close.getAttribute('title')]).toEqual(
      ['Fechar', 'Fechar'],
    )
  })

  it('sets the form owner and autofocus of a button only when given', () => {
    const plain = createButton({ text: 'Go' })
    const given = createButton({ text: 'Go', form: 'f1', autofocus: true })

    expect(plain.hasAttribute('form')).toBe(false)
    expect(plain.hasAttribute('autofocus')).toBe(false)
    expect(given.getAttribute('form')).toBe('f1')
    expect(given.hasAttribute('autofocus')).toBe(true)
  })

  it('never creates a form of its own, even with actions', () => {
    const dialog = createDialog({
      content: document.createElement('p'),
      footerActions: [createButton({ text: 'Go', type: 'submit' })],
    })

    expect(dialog.querySelector('form')).toBeNull()
  })

  it('is named by its title and has no footer without footer actions', () => {
    const dialog = createDialog({
      title: 'Manage',
      content: document.createElement('p'),
    })

    const title = dialog.querySelector('.ytr-dialog__title')!
    expect(dialog.getAttribute('aria-labelledby')).toBe(title.id)
    expect(dialog.querySelector('.ytr-dialog__footer')).toBeNull()
  })

  it('runs onClose each time the dialog closes', () => {
    const content = document.createElement('p')
    const dialog = createDialog({
      content,
      onClose: () => content.append('closed'),
    })

    dialog.showModal()
    dialog.close()
    dialog.showModal()
    dialog.querySelector<HTMLButtonElement>('.ytr-dialog__close-button')!.click()

    expect(content.textContent).toBe('closedclosed')
  })

  it('points aria-labelledby at a title only when there is one', () => {
    const dialog = createDialog({ content: document.createElement('p') })

    expect(dialog.hasAttribute('aria-labelledby')).toBe(false)
  })

  describe('backdrop click', () => {
    const dialogWith = (content: HTMLElement) => {
      const dialog = createDialog({ content })
      dialog.showModal()
      return dialog
    }

    it('closes the dialog', () => {
      const dialog = dialogWith(document.createElement('p'))

      clickBackdrop(dialog)

      expect(dialog.open).toBe(false)
    })

    it('ignores a click inside the dialog', () => {
      const dialog = dialogWith(document.createElement('p'))

      dialog.querySelector<HTMLElement>('.ytr-dialog-wrapper')!.click()

      expect(dialog.open).toBe(true)
    })

    it('is blocked by an open Select, then closes on the next click', () => {
      const select = createSelect(
        'Sort',
        'sort',
        [{ label: 'Newest', value: 'new' }],
        'new',
      )
      const dialog = dialogWith(select)
      const toggle = select.querySelector<HTMLInputElement>(
        '.ytr-select__button-input',
      )!

      toggle.click()
      clickBackdrop(dialog)
      expect(dialog.open).toBe(true)
      expect(toggle.getAttribute('aria-expanded')).toBe('false')

      clickBackdrop(dialog)
      expect(dialog.open).toBe(false)
    })

    it('is blocked only by an open popup control', () => {
      const content = document.createElement('div')
      const popup = document.createElement('button')
      popup.setAttribute('aria-haspopup', 'listbox')
      const collapsible = document.createElement('button')
      collapsible.setAttribute('aria-expanded', 'true')
      content.append(popup, collapsible)
      const dialog = dialogWith(content)

      popup.setAttribute('aria-expanded', 'true')
      clickBackdrop(dialog)
      expect(dialog.open).toBe(true)

      popup.setAttribute('aria-expanded', 'false')
      clickBackdrop(dialog)
      expect(dialog.open).toBe(false)
    })
  })

  describe('drag from inside the dialog to the backdrop', () => {
    it('keeps the dialog open and the typed value', () => {
      const form = createForm({
        fields: [createInput({ label: 'Name', name: 'name' })],
        schema: v.object({}),
        onSubmit: () => {},
      })
      const dialog = createDialog({ content: form, onClose: () => form.reset() })
      dialog.showModal()
      const input = form.querySelector('input')!
      input.value = 'typed'

      input.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      dialog.click()

      expect(dialog.open).toBe(true)
      expect(input.value).toBe('typed')
    })

    it('keeps the dialog open when the press starts on the backdrop and ends inside', () => {
      const dialog = createDialog({ content: document.createElement('p') })
      dialog.showModal()

      dialog.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      dialog
        .querySelector('.ytr-dialog-wrapper')!
        .dispatchEvent(new Event('pointerup', { bubbles: true }))
      dialog.click()

      expect(dialog.open).toBe(true)
    })

    it('closes when the press starts and ends on the backdrop', () => {
      const dialog = createDialog({ content: document.createElement('p') })
      dialog.showModal()

      dialog.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      dialog.dispatchEvent(new Event('pointerup', { bubbles: true }))
      dialog.click()

      expect(dialog.open).toBe(false)
    })

    it('does not carry a press over a close into the next backdrop click', () => {
      const dialog = createDialog({ content: document.createElement('p') })
      dialog.showModal()
      dialog.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      dialog.close()
      dialog.showModal()

      dialog.click()

      expect(dialog.open).toBe(true)
    })
  })

  describe('abort signal', () => {
    it('closes an open dialog and removes it from the page', () => {
      const controller = new AbortController()
      const dialog = createDialog({
        content: document.createElement('p'),
        signal: controller.signal,
      })
      dialog.showModal()
      expect(dialog.open).toBe(true)

      controller.abort()

      expect(dialog.open).toBe(false)
      expect(dialog.isConnected).toBe(false)
    })

    it('stops listening to the signal once the dialog is closed and removed', () => {
      const controller = new AbortController()
      const removeListener = vi.spyOn(controller.signal, 'removeEventListener')
      const dialog = createDialog({
        content: document.createElement('p'),
        signal: controller.signal,
        onClose: () => dialog.remove(),
      })
      dialog.showModal()

      dialog.close()

      expect(removeListener).toHaveBeenCalledWith('abort', expect.any(Function))
    })

    it('leaves a dialog detached and closed for an aborted signal', () => {
      const dialog = createDialog({
        content: document.createElement('p'),
        signal: AbortSignal.abort(),
      })

      expect(dialog.isConnected).toBe(false)
      expect(dialog.open).toBe(false)
    })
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
})
