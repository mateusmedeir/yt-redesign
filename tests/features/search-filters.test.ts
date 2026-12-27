import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import searchFiltersFeature from '../../src/features/search-filters'
import { $, $$, loadPage, parseFixtureSection } from '../page'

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

describe('against the results fixture (2026-12-26)', () => {
  const RESULTS = parseFixtureSection('results/2026-12-26.html', 'ytd-search')
  const FILTER_LABELS = ['Type:', 'Upload date:', 'Duration:', 'Sort by:']

  let controller: AbortController

  const mount = (signal: AbortSignal) =>
    searchFiltersFeature.mount({ route: 'results', signal })

  beforeEach(() => {
    controller = new AbortController()
  })

  afterEach(() => {
    controller.abort()
  })

  it('puts its filters first in the results container', () => {
    loadPage(RESULTS)

    expect(mount(controller.signal)).toBe(true)

    const filters = $('.yt-results-filters')
    expect($('ytd-search #container').firstElementChild).toBe(filters)
    expect(
      $$('.ytr-select__label', filters).map((label) => label.textContent),
    ).toEqual(FILTER_LABELS)
  })

  it('mounts once however many times it runs', () => {
    loadPage(RESULTS)

    expect(mount(controller.signal)).toBe(true)
    expect(mount(controller.signal)).toBe(true)

    expect($$('.yt-results-filters')).toHaveLength(1)
  })

  it('removes its filters when the signal aborts', () => {
    loadPage(RESULTS)
    mount(controller.signal)
    expect($$('.yt-results-filters')).toHaveLength(1)

    controller.abort()

    expect($$('.yt-results-filters')).toHaveLength(0)
  })
})
