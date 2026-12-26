import { describe, expect, it } from 'vitest'

import { createSelect } from '../../src/components/select'

function mountSelect() {
  const select = createSelect(
    'Sort',
    'sort',
    [
      { label: 'Newest', value: 'new' },
      { label: 'Oldest', value: 'old' },
    ],
    'new',
  )
  document.body.appendChild(select)
  const toggle = select.querySelector<HTMLInputElement>(
    '.ytr-select__button-input',
  )!
  return { select, toggle }
}

describe('select popup state', () => {
  it('marks its arrow icon as decorative', () => {
    const { select } = mountSelect()

    expect(
      select.querySelector('.ytr-select__icon')?.getAttribute('alt'),
    ).toBe('')
  })

  it('declares a closed listbox popup before it is opened', () => {
    const { toggle } = mountSelect()

    expect(toggle.getAttribute('aria-haspopup')).toBe('listbox')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('reports expanded while open and collapsed once toggled again', () => {
    const { toggle } = mountSelect()

    toggle.click()
    expect(toggle.getAttribute('aria-expanded')).toBe('true')

    toggle.click()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('collapses after a click outside it', () => {
    const { toggle } = mountSelect()
    toggle.click()

    document.body.click()

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('stays open after an outside click once its signal aborts', () => {
    const controller = new AbortController()
    const select = createSelect(
      'Sort',
      'sort',
      [{ label: 'Newest', value: 'new' }],
      'new',
      undefined,
      controller.signal,
    )
    document.body.appendChild(select)
    const toggle = select.querySelector<HTMLInputElement>(
      '.ytr-select__button-input',
    )!
    toggle.click()

    controller.abort()
    document.body.click()

    expect(toggle.getAttribute('aria-expanded')).toBe('true')
  })

  it('collapses after picking an option with the mouse', () => {
    const { select, toggle } = mountSelect()
    toggle.click()

    select
      .querySelectorAll<HTMLInputElement>('.ytr-select__option input')[1]!
      .dispatchEvent(
        new PointerEvent('click', { bubbles: true, pointerType: 'mouse' }),
      )

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })
})
