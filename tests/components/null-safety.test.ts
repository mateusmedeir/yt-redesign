import { describe, expect, it } from 'vitest'

import { getInputValue } from '../../src/components/input'
import { getMultSelectValue } from '../../src/components/mult-select'
import { createSelect } from '../../src/components/select'

describe('component null safety', () => {
  it('returns an empty value when getInputValue receives a wrapper without an input', () => {
    const wrapper = document.createElement('div')
    wrapper.setAttribute('data-default-value', 'initial')

    expect(getInputValue(wrapper)).toEqual({
      value: '',
      defaultValue: 'initial',
    })
  })

  it('falls back to the first option or empty string when createSelect receives an unknown selectedValue', () => {
    const withOptions = createSelect(
      'Sort',
      'sort',
      [
        { label: 'Newest', value: 'newest' },
        { label: 'Oldest', value: 'oldest' },
      ],
      'nonexistent',
    )
    expect(withOptions.querySelector('.ytr-select__selected-label')?.textContent).toBe(
      'Newest',
    )

    const withoutOptions = createSelect('Sort', 'sort', [], 'nonexistent')
    expect(
      withoutOptions.querySelector('.ytr-select__selected-label')?.textContent,
    ).toBe('')
  })

  it('returns an empty defaultValue array when data-default-value is absent in getMultSelectValue', () => {
    const wrapper = document.createElement('div')

    expect(getMultSelectValue(wrapper)).toEqual({
      value: [],
      defaultValue: [],
    })
  })
})
