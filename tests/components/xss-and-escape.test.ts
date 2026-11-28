import { describe, expect, it } from 'vitest'

import { createButton } from '../../src/components/button'
import { createDialog } from '../../src/components/dialog'
import { createInput } from '../../src/components/input'
import { createMultSelect } from '../../src/components/mult-select'
import { createSelect } from '../../src/components/select'
import { createTabs } from '../../src/components/tabs'

const XSS_PAYLOAD = '<img src="x" onerror="window.__xss=1"><b>Bob & Co</b>'

function assertNoInjectedElements(root: Element) {
  expect(root.querySelector('img[onerror]')).toBeNull()
  expect(root.querySelector('b')).toBeNull()
}

describe('components XSS safety and CSS.escape', () => {
  it('renders dynamic text as literal text in button, dialog, input, select and tabs', () => {
    const button = createButton({ text: XSS_PAYLOAD })
    expect(button.querySelector('.ytr-button__text')?.textContent).toBe(XSS_PAYLOAD)
    assertNoInjectedElements(button)

    const content = document.createElement('div')
    const dialog = createDialog({ title: XSS_PAYLOAD, content })
    expect(dialog.querySelector('.ytr-dialog__title')?.textContent).toBe(XSS_PAYLOAD)
    assertNoInjectedElements(dialog)

    const input = createInput({ label: XSS_PAYLOAD, name: 'test-input' })
    expect(input.querySelector('.ytr-input__label')?.textContent).toBe(XSS_PAYLOAD)
    assertNoInjectedElements(input)

    const select = createSelect(XSS_PAYLOAD, 'sort', [
      { label: XSS_PAYLOAD, value: 'a' },
      { label: '<img onerror="1">Second', value: 'b' },
    ], 'a')
    expect(select.querySelector('.select__label')?.textContent).toBe(`${XSS_PAYLOAD}:`)
    expect(select.querySelector('.select__selected-label')?.textContent).toBe(XSS_PAYLOAD)
    assertNoInjectedElements(select)

    const secondInput = select.querySelectorAll<HTMLInputElement>('.select__option input')[1]!
    secondInput.click()
    expect(select.querySelector('.select__selected-label')?.textContent).toBe(
      '<img onerror="1">Second',
    )
    assertNoInjectedElements(select)

    const tabs = createTabs({
      name: 'view-tabs',
      options: [{ label: XSS_PAYLOAD, value: 'v1', checked: true }],
    })
    expect(tabs.querySelector('.ytr-tabs__option span')?.textContent).toBe(XSS_PAYLOAD)
    assertNoInjectedElements(tabs)
  })

  it('renders mult-select labels safely and filters options with & as text', () => {
    const multSelect = createMultSelect(XSS_PAYLOAD, 'channels', 'Search', [
      { label: XSS_PAYLOAD, value: 'xss', checked: true },
      { label: 'Tom & Jerry', value: 'tj', checked: false },
    ])

    expect(multSelect.querySelector('.ytr-mult-select__label')?.textContent).toBe(XSS_PAYLOAD)
    expect(
      multSelect.querySelector('.ytr-mult-select__selected-option-label')?.textContent,
    ).toBe(XSS_PAYLOAD)
    expect(multSelect.querySelector('.ytr-mult-select__option-label')?.textContent).toBe(
      XSS_PAYLOAD,
    )
    assertNoInjectedElements(multSelect)

    // Remove the empty-state item before testing the search filter (empty-state
    // null guard is fixed in PR 3; here we verify textContent matching for `&`).
    multSelect.querySelector('.ytr-mult-select__empty')?.remove()

    const search = multSelect.querySelector<HTMLInputElement>('.ytr-mult-select__input')!
    search.value = 'tom & jerry'
    search.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }))

    const options = multSelect.querySelectorAll<HTMLLIElement>('.ytr-mult-select__option')
    expect(options[0]!.hidden).toBe(true)
    expect(options[1]!.hidden).toBe(false)
  })

  it('escapes CSS-special characters in mult-select option values on toggle and reset', () => {
    // Backslash is interpreted as a CSS escape sequence unless CSS.escape() is
    // applied (happy-dom rejects `\"` inside double-quoted attribute selectors,
    // so we use `\` + brackets to prove escaping in happy-dom).
    const trickyValue = 'Channel A\\B [1]'
    const multSelect = createMultSelect('Channels', 'channels', 'Search', [
      { label: trickyValue, value: trickyValue, checked: true },
    ])

    const optionInput = multSelect.querySelector<HTMLInputElement>(
      '.ytr-mult-select__option input',
    )!
    const selectedContainer = multSelect.querySelector('.ytr-mult-select__selected-options')!

    expect(selectedContainer.children).toHaveLength(1)

    // Toggle off -> queries `div[value="${CSS.escape(option.value)}"]`
    optionInput.click()
    expect(selectedContainer.children).toHaveLength(0)

    // Reset -> queries `input[value="${CSS.escape(option.value)}"]`
    multSelect.dispatchEvent(new Event('reset'))
    expect(selectedContainer.children).toHaveLength(1)
  })
})
