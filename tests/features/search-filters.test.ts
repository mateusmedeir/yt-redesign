import { expect, it } from 'vitest'

import searchFiltersFeature from '../../src/features/search-filters'

it('removes its filters and stops closing their selects once the signal aborts', () => {
  document.body.innerHTML = '<ytd-search><div id="container"></div></ytd-search>'
  const controller = new AbortController()

  expect(
    searchFiltersFeature.mount({ route: 'results', signal: controller.signal }),
  ).toBe(true)
  const toggle = document.querySelector<HTMLInputElement>(
    '.ytr-select__button-input',
  )!
  const select = toggle.closest('.ytr-select')!
  toggle.click()
  expect(toggle.getAttribute('aria-expanded')).toBe('true')

  controller.abort()
  document.body.click()

  expect(document.querySelector('.yt-results-filters')).toBeNull()
  expect(select.classList.contains('ytr-select--active')).toBe(true)
})
