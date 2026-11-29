import { describe, expect, it, onTestFinished } from 'vitest'

import { createDialog } from '../../src/components/dialog'
import {
  createMultSelect,
  getMultSelectValue,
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

  it('disables Submit when "×" removes the last selected option, without submitting', () => {
    let submitted = false
    const wrapper = createMultSelect('Channels', 'channels', 'Search', [
      option('Alpha', true),
    ])
    const dialog = createDialog({
      content: wrapper,
      onSubmit: () => {
        submitted = true
      },
      submitText: 'Save',
      validateForm: (form) => getMultSelectValue(form).value.length > 0,
    })
    dialog.showModal()
    const submit = dialog.querySelector<HTMLButtonElement>(
      'button[variant="accent"]',
    )!
    const remove = wrapper.querySelector<HTMLButtonElement>(
      '.ytr-mult-select__selected-option-remove',
    )!
    expect(submit.disabled).toBe(false)

    remove.click()

    expect(remove.type).toBe('button')
    expect(getMultSelectValue(wrapper).value).toEqual([])
    expect(submit.disabled).toBe(true)
    expect(submitted).toBe(false)
    expect(dialog.open).toBe(true)
  })

  it('closes on an outside click only while it is open', () => {
    const wrapper = mountMultSelect([option('Alpha')])
    const multSelect = wrapper.querySelector('.ytr-mult-select')!

    multSelect.setAttribute('active', 'true')
    document.body.click()
    expect(multSelect.getAttribute('active')).toBe('false')

    const rewrites = new MutationObserver(() => {})
    rewrites.observe(multSelect, { attributes: true })
    document.body.click()
    expect(rewrites.takeRecords()).toEqual([])
    rewrites.disconnect()
  })

  it('records only the checked options as default, keeping commas in names', () => {
    const wrapper = mountMultSelect([
      option('Earth, Wind & Fire', true),
      option('Unchecked'),
      option('Plain', true),
    ])

    expect(getMultSelectValue(wrapper).defaultValue).toEqual([
      'Earth, Wind & Fire',
      'Plain',
    ])
  })
})
