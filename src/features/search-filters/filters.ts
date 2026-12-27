import type { SelectOption } from '../../components/select'

export interface FilterOption extends SelectOption {
  value2?: string
}

export interface Filter {
  label: string
  name: string
  options: FilterOption[]
  selected: string
}

export type FilterName = 'type' | 'uploadDate' | 'duration' | 'sortBy'

export const resultsFilters: Record<FilterName, Filter> = {
  type: {
    label: 'Type',
    name: 'type',
    options: [
      { label: 'All', value: 'any' },
      { label: 'Video', value: 'AB', value2: 'E' },
      { label: 'Channel', value: 'AC' },
      { label: 'Playlist', value: 'AD' },
      { label: 'Movie', value: 'AE', value2: 'Q' },
    ],
    selected: 'any',
  },
  uploadDate: {
    label: 'Upload date',
    name: 'uploadDate',
    options: [
      { label: 'Any Time', value: 'any' },
      { label: 'Last hour', value: 'BEA' },
      { label: 'Today', value: 'CEA' },
      { label: 'This week', value: 'DEA' },
      { label: 'This month', value: 'EEA' },
      { label: 'This year', value: 'FEA' },
    ],
    selected: 'any',
  },
  duration: {
    label: 'Duration',
    name: 'duration',
    options: [
      { label: 'Any', value: 'any' },
      { label: 'Under 4 minutes', value: 'GAE', value2: 'YAQ' },
      { label: '4-20 minutes', value: 'GAM', value2: 'YAW' },
      { label: 'Over 20 minutes', value: 'GAI', value2: 'YAg' },
    ],
    selected: 'any',
  },
  sortBy: {
    label: 'Sort by',
    name: 'sortBy',
    options: [
      { label: 'Relevance', value: 'CAA' },
      { label: 'Upload date', value: 'CAI' },
      { label: 'View count', value: 'CAM' },
      { label: 'Rating', value: 'CAE' },
    ],
    selected: 'CAA',
  },
}

function findSelectedOption(
  oldParams: string,
  filter: Filter,
  separators: string[],
  before = '',
): FilterOption | undefined {
  return filter.options.find((option) =>
    separators.some((separator) => {
      const baseValue = `${separator}${before}${option.value}`
      return (
        oldParams.includes(baseValue) ||
        (option.value2 &&
          oldParams.includes(`${separator}${before}${option.value2}`))
      )
    }),
  )
}

function setSelectedFilter(
  oldParams: string,
  name: string,
  separators: string[] = [],
  before?: string,
): string | null {
  if (before == 'any') before = ''

  const filter: Filter | undefined = resultsFilters[name as FilterName]
  if (!filter) return null

  const selected =
    before || separators.length
      ? findSelectedOption(oldParams, filter, separators, before)
      : findSelectedOption(oldParams, filter, [''])

  // Every filter has at least one option.
  return (filter.selected = selected?.value || filter.options[0]!.value)
}

/** Reads the `sp` parameter. Truthy when an upload date is selected. */
export function setSelectedFiltersFromUrl(): boolean | undefined {
  const urlParams = new URLSearchParams(window.location.search)
  const oldParams = urlParams.get('sp')

  if (!oldParams) return

  const separators = ['SAh', 'SBB', 'SBAg', 'SBgg']

  setSelectedFilter(oldParams, 'sortBy')
  const selectedUploadDate = setSelectedFilter(
    oldParams,
    'uploadDate',
    separators,
  )
  setSelectedFilter(oldParams, 'duration')
  setSelectedFilter(
    oldParams,
    'type',
    separators,
    selectedUploadDate ?? undefined,
  )

  return !!selectedUploadDate && selectedUploadDate !== 'any'
}

type ParamValue = Pick<FilterOption, 'value' | 'value2'>

export function applyFilter(event: Event): void {
  const { name, value } = event.target as HTMLInputElement

  const url = new URL(window.location.href)
  const oldParams = url.searchParams.get('sp')

  if (oldParams) setSelectedFilter(oldParams, name)

  // TODO(phase-2): throws when the click did not land on an input.
  resultsFilters[name as FilterName]!.selected = value

  const newParamsObj: Record<string, ParamValue | undefined> =
    Object.fromEntries(
      Object.entries(resultsFilters)
        .filter(([, filter]) => filter.selected !== 'any')
        .map(([key, filter]) => [
          key,
          {
            value: filter.selected,
            value2:
              filter.options.find((option) => option.value === filter.selected)!
                .value2 || '',
          },
        ]),
    )

  let newParams = ''

  if (
    !newParamsObj['type'] &&
    (newParamsObj['uploadDate'] || newParamsObj['duration'])
  ) {
    newParamsObj['type'] = resultsFilters.type.options[1]
  }

  const { sortBy, uploadDate, duration, type } = newParamsObj

  // `type` is set whenever an upload date or a duration is.
  if (sortBy && uploadDate && duration) {
    const separator = 'SBgg'

    newParams = `${sortBy.value}${separator}${uploadDate.value}${type!.value2}${duration.value2}`
  } else if (sortBy && uploadDate) {
    const separator = 'SBAg'

    newParams = `${sortBy.value}${separator}${uploadDate.value}${type!.value2}`
  } else if (sortBy && duration) {
    const separator = 'SBB'

    newParams = `${sortBy.value}${separator}${type!.value}${duration.value}`
  } else if (sortBy && type) {
    const separator = 'SAh'

    newParams = `${sortBy.value}${separator}${type.value}`
  } else if (sortBy) {
    newParams = sortBy.value
  }

  url.searchParams.set('sp', newParams)
  window.location.href = url.href
}
