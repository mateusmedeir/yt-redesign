import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import searchFiltersFeature from '../../src/features/search-filters'
import { resultsFilters } from '../../src/features/search-filters/filters'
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
    for (const filter of Object.values(resultsFilters)) {
      filter.selected = filter.options[0]!.value
      filter.options.forEach((option) => {
        option.disabled = false
      })
    }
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

  it('words the filters in the page language and keeps only the video and movie types enabled', () => {
    document.documentElement.lang = 'pt-BR'
    history.replaceState({}, '', '/results?search_query=test&sp=CAISBAgCEAE')
    loadPage(RESULTS)

    expect(mount(controller.signal)).toBe(true)

    const [typeSelect] = $$('.ytr-select')
    const enabled = $$<HTMLInputElement>('input[type="radio"]', typeSelect)
      .filter((input) => !input.disabled)
    expect([
      $$('.ytr-select__label').map((label) => label.textContent),
      enabled.map((input) => input.value),
      enabled.map((input) => input.nextElementSibling!.textContent),
    ]).toEqual([
      ['Tipo:', 'Data do upload:', 'Duração:', 'Ordenar por:'],
      ['AB', 'AE'],
      ['Vídeo', 'Filme'],
    ])
  })

  it('labels the upload date sort option on its own', () => {
    document.documentElement.lang = 'ru'
    loadPage(RESULTS)

    expect(mount(controller.signal)).toBe(true)

    const sortSelect = $$('.ytr-select')[3]!
    expect(
      $$<HTMLInputElement>('input[type="radio"]', sortSelect).map(
        (input) => input.nextElementSibling!.textContent,
      ),
    ).toContain('По дате загрузки')
  })
})
