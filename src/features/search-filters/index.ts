import { createSelect } from '../../components/select'
import { translate } from '../../i18n'
import { createHtmlElement, queryOwn } from '../../utils/dom'
import { logger } from '../../utils/logger'
import { PROBE, q } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import {
  applyFilter,
  resultsFilters,
  setSelectedFiltersFromUrl,
} from './filters'

const UPLOAD_DATE_COMPATIBLE_TYPES = new Set(['AB', 'AE'])

function createFilters(signal: AbortSignal): boolean {
  if (signal.aborted) return false

  const existingFiltersContainer = queryOwn('yt-results-filters')
  if (existingFiltersContainer) return true

  const searchContainer = q('searchFilters.container', document, PROBE)

  if (searchContainer) {
    if (setSelectedFiltersFromUrl()) {
      resultsFilters.type.options.forEach((option) => {
        if (!UPLOAD_DATE_COMPATIBLE_TYPES.has(option.value)) {
          // TODO(phase-3): never reset; the module is rebuilt then.
          option.disabled = true
        }
      })
    }

    const filtersContainer = createHtmlElement('div', 'yt-results-filters')

    for (const filter of Object.values(resultsFilters)) {
      const select = createSelect(
        translate(filter.label),
        filter.name,
        filter.options.map((option) => ({
          ...option,
          label: translate(option.label),
        })),
        filter.selected,
        applyFilter,
        signal,
      )
      filtersContainer.appendChild(select)
    }

    searchContainer.insertBefore(filtersContainer, searchContainer.firstChild)
    signal.addEventListener('abort', () => filtersContainer.remove(), {
      once: true,
    })

    return true
  }

  return false
}

function mountSearchFilters({ signal }: FeatureContext): boolean {
  try {
    return createFilters(signal)
  } catch (error) {
    logger.debug('search filters', error)
    return false
  }
}

export default defineFeature({
  name: 'search-filters',
  routes: ['results'],
  mount: mountSearchFilters,
})
