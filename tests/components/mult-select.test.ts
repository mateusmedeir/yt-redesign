import * as v from 'valibot'
import { describe, expect, it, onTestFinished } from 'vitest'

import { createButton } from '../../src/components/button'
import { createDialog } from '../../src/components/dialog'
import { createForm } from '../../src/components/form'
import { readFieldValue } from '../../src/components/form/field-errors'
import {
  createMultSelect,
  type MultSelectOption,
} from '../../src/components/mult-select'

function mountMultSelect(options: MultSelectOption[]) {
  const wrapper = createMultSelect('Channels', 'channels', 'Search', options)
  document.body.appendChild(wrapper)
  return wrapper
}

const option = (value: string, checked = false) => ({
  label: value,
  value,
  checked,
})

function collectUncaughtErrors(): unknown[] {
  const errors: unknown[] = []
  const listening = new AbortController()
  window.addEventListener(
    'error',
    (event) => errors.push((event as ErrorEvent).error),
    { signal: listening.signal },
  )
  onTestFinished(() => listening.abort())
  return errors
}

describe('mult-select', () => {
  it('marks every option check icon as decorative', () => {
    const wrapper = mountMultSelect([option('Alpha'), option('Beta')])
    const icons = wrapper.querySelectorAll('.ytr-mult-select__option-check')

    expect(icons).toHaveLength(2)
    icons.forEach((icon) => expect(icon.getAttribute('alt')).toBe(''))
  })

  it('filters the options without failing on the empty-state item', () => {
    const wrapper = mountMultSelect([option('Alpha'), option('Beta')])
    const errors = collectUncaughtErrors()
    const search = wrapper.querySelector<HTMLInputElement>(
      '.ytr-mult-select__input',
    )!

    search.value = 'bet'
    search.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }))

    expect(errors).toEqual([])
    expect(
      Array.from(
        wrapper.querySelectorAll<HTMLElement>('.ytr-mult-select__option'),
        (item) => item.hidden,
      ),
    ).toEqual([true, false])
    expect(
      wrapper.querySelector<HTMLElement>('.ytr-mult-select__empty')!.hidden,
    ).toBe(false)
  })

  it('keeps Submit enabled when "×" removes the last selected option, without submitting', () => {
    const wrapper = createMultSelect('Channels', 'channels', 'Search', [
      option('Alpha', true),
    ])
    let submitted = false
    const form = createForm({
      fields: [wrapper],
      schema: v.object({}),
      onSubmit: () => {
        submitted = true
      },
    })
    const submit = createButton({ text: 'Save', type: 'submit', form: form.id })
    const dialog = createDialog({ content: form, footerActions: [submit] })
    dialog.showModal()
    const remove = wrapper.querySelector<HTMLButtonElement>(
      '.ytr-mult-select__selected-option-remove',
    )!

    remove.click()

    expect(remove.type).toBe('button')
    expect(readFieldValue(wrapper)).toEqual([])
    expect(submit.disabled).toBe(false)
    expect(submitted).toBe(false)
    expect(dialog.open).toBe(true)
  })

  it('closes an open dropdown on an outside click, not on a click inside it', () => {
    const wrapper = mountMultSelect([option('Alpha')])
    const multSelect = wrapper.querySelector('.ytr-mult-select')!
    wrapper.querySelector<HTMLInputElement>('.ytr-mult-select__input')!.focus()

    wrapper.querySelector<HTMLElement>('.ytr-mult-select__options')!.click()
    expect(multSelect.getAttribute('active')).toBe('true')

    document.body.click()
    expect(multSelect.getAttribute('active')).toBe('false')
  })

  it.each(['button', 'button img'])(
    'keeps the dropdown open when a chip is removed by clicking its %s',
    (clicked) => {
      const wrapper = mountMultSelect([option('Alpha', true)])
      const multSelect = wrapper.querySelector('.ytr-mult-select')!
      wrapper
        .querySelector<HTMLInputElement>('.ytr-mult-select__input')!
        .focus()

      wrapper
        .querySelector<HTMLElement>(
          `.ytr-mult-select__selected-option ${clicked}`,
        )!
        .click()

      expect(readFieldValue(wrapper)).toEqual([])
      expect(multSelect.getAttribute('active')).toBe('true')
    },
  )

  it('closes only the open dropdown, not its dialog, on a backdrop click', () => {
    const content = createMultSelect('Channels', 'channels', 'Search', [
      option('Alpha'),
    ])
    const dialog = createDialog({ title: 'Manage', content })
    onTestFinished(() => dialog.remove())
    dialog.showModal()
    const multSelect = content.querySelector('.ytr-mult-select')!
    content.querySelector<HTMLInputElement>('.ytr-mult-select__input')!.focus()
    expect(multSelect.getAttribute('active')).toBe('true')

    dialog.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    dialog.click()

    expect(dialog.open).toBe(true)
    expect(multSelect.getAttribute('active')).toBe('false')
    expect(
      content.querySelector('.ytr-mult-select__input')!.getAttribute('aria-expanded'),
    ).toBe('false')
  })

  it('stops reacting to window events once its signal aborts', () => {
    const controller = new AbortController()
    const wrapper = createMultSelect(
      'Channels',
      'channels',
      'Search',
      [option('Alpha')],
      controller.signal,
    )
    document.body.appendChild(wrapper)
    const multSelect = wrapper.querySelector<HTMLElement>('.ytr-mult-select')!
    const options = wrapper.querySelector<HTMLElement>(
      '.ytr-mult-select__options',
    )!
    const input = wrapper.querySelector<HTMLInputElement>(
      '.ytr-mult-select__input',
    )!
    input.focus()
    expect(multSelect.getAttribute('active')).toBe('true')
    options.style.maxWidth = '1px'
    Object.defineProperty(multSelect, 'offsetWidth', { value: 321 })

    controller.abort()
    document.body.click()
    const escape = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    })
    window.dispatchEvent(escape)
    window.dispatchEvent(new Event('resize'))

    expect(multSelect.getAttribute('active')).toBe('true')
    expect(escape.defaultPrevented).toBe(false)
    expect(options.style.maxWidth).toBe('1px')
  })

  it.each([
    { isComposing: false, prevented: true },
    { isComposing: true, prevented: false },
  ])(
    'Enter on an option checkbox is prevented only when not composing ($isComposing)',
    ({ isComposing, prevented }) => {
      const wrapper = mountMultSelect([option('Alpha')])
      const checkbox = wrapper.querySelector<HTMLInputElement>(
        '.ytr-mult-select__option input[type="checkbox"]',
      )!
      const enter = new KeyboardEvent('keydown', {
        key: 'Enter',
        isComposing,
        bubbles: true,
        cancelable: true,
      })

      checkbox.dispatchEvent(enter)

      expect(enter.defaultPrevented).toBe(prevented)
    },
  )

  it('names each chip remove button after its channel', () => {
    const wrapper = mountMultSelect([
      option('Alpha', true),
      option('Beta', true),
    ])
    const removeButtons = Array.from(
      wrapper.querySelectorAll('.ytr-mult-select__selected-option-remove'),
    )

    expect(
      removeButtons.map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Remove Alpha', 'Remove Beta'])
    expect(
      removeButtons.map((button) =>
        button.querySelector('img')!.getAttribute('alt'),
      ),
    ).toEqual(['', ''])
  })

  it('words the remove buttons and the empty row in the page language', () => {
    document.documentElement.lang = 'de-DE'

    const wrapper = mountMultSelect([option('Alpha', true)])

    expect([
      wrapper
        .querySelector('.ytr-mult-select__selected-option-remove')!
        .getAttribute('aria-label'),
      wrapper.querySelector('.ytr-mult-select__empty')!.textContent,
    ]).toEqual(['Alpha entfernen', 'Keine Ergebnisse gefunden.'])
  })

  it('draws the chip remove icon in the colour that contrasts with the chip', () => {
    const wrapper = mountMultSelect([option('Alpha', true)])

    const remove = wrapper.querySelector(
      '.ytr-mult-select__selected-option-remove',
    )!

    expect(remove.getAttribute('variant')).toBe('ghost')
    expect(remove.getAttribute('size')).toBe('icon')
    expect(remove.querySelector('img')!.getAttribute('data-color')).toBe(
      'black',
    )
  })

  it.each([
    [false, true],
    [true, false],
  ])(
    'while composing=%s, cancels Enter in the search: %s',
    (isComposing, cancelled) => {
      const wrapper = mountMultSelect([option('Alpha')])
      const keydown = new KeyboardEvent('keydown', {
        key: 'Enter',
        isComposing,
        bubbles: true,
        cancelable: true,
      })

      wrapper.querySelector('.ytr-mult-select__input')!.dispatchEvent(keydown)

      expect(keydown.defaultPrevented).toBe(cancelled)
    },
  )

  it('restores its defaults on a reset event without a form around it', () => {
    const wrapper = mountMultSelect([option('Alpha', true), option('Beta')])
    const search = wrapper.querySelector<HTMLInputElement>(
      '.ytr-mult-select__input',
    )!
    const inputs = wrapper.querySelectorAll<HTMLInputElement>(
      '.ytr-mult-select__option input',
    )
    inputs[0]!.click()
    inputs[1]!.click()
    search.value = 'be'

    wrapper.dispatchEvent(new Event('reset'))

    expect(Array.from(inputs, (input) => input.checked)).toEqual([true, false])
    expect(readFieldValue(wrapper)).toEqual(['Alpha'])
    expect(
      wrapper.querySelectorAll('.ytr-mult-select__selected-option'),
    ).toHaveLength(1)
    expect(search.value).toBe('')
  })
})
