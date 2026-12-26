import { describe, expect, it } from 'vitest'

import { createTabs, selectTab } from '../../src/components/tabs'

describe('selectTab', () => {
  const tabs = () =>
    createTabs({
      name: 'sample',
      options: [
        { label: 'One', value: 'one', checked: true },
        { label: 'Two', value: 'two' },
      ],
    })

  it('checks the input with the given value', () => {
    const root = document.createElement('div')
    root.append(tabs())

    selectTab(root, 'two')

    const [one, two] = Array.from(root.querySelectorAll('input'))
    expect(one!.checked).toBe(false)
    expect(two!.checked).toBe(true)
  })

  it('selects a value containing quotes or brackets', () => {
    const root = document.createElement('div')
    root.append(
      createTabs({
        name: 'sample',
        options: [
          { label: 'One', value: 'one', checked: true },
          { label: 'Odd', value: 'a"b]' },
        ],
      }),
    )

    selectTab(root, 'a"b]')

    expect(root.querySelectorAll('input')[1]!.checked).toBe(true)
  })

  it('does nothing for an unknown value', () => {
    const root = document.createElement('div')
    root.append(tabs())

    selectTab(root, 'none')

    expect(root.querySelector<HTMLInputElement>('input')!.checked).toBe(true)
  })
})
