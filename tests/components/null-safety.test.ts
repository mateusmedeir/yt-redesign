import { describe, expect, it } from 'vitest'

import { createSelect } from '../../src/components/select'

describe('component null safety', () => {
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
})
