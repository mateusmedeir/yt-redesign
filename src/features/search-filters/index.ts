import { createSelect } from '../../components/select'
import { queryOwn } from '../../utils/dom'
import { logger } from '../../utils/logger'
import { PROBE, q } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import {
  applyFilter,
  resultsFilters,
  setSelectedFiltersFromUrl,
} from './filters'

function createFilters(signal: AbortSignal): boolean {
  if (signal.aborted) return false

  const existingFiltersContainer = queryOwn('yt-results-filters')
  if (existingFiltersContainer) return true

  const searchContainer = q('searchFilters.container', document, PROBE)

  if (searchContainer) {
    if (setSelectedFiltersFromUrl()) {
      resultsFilters.type.options.forEach((option) => {
        if (option.label != 'Video' && option.label != 'Movie') {
          // TODO(phase-3): never reset; the module is rebuilt then.
          option.disabled = true
        }
      })
    }

    const filtersContainer = document.createElement('div')
    filtersContainer.classList.add('yt-results-filters')

    for (const filter of Object.values(resultsFilters)) {
      const select = createSelect(
        filter.label,
        filter.name,
        filter.options,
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
