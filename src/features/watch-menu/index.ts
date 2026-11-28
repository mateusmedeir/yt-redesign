import { icons } from '../../utils/assets'
import { logger } from '../../utils/logger'
import { defineFeature } from '../types'

let oldData = { date: '', views: '' }

function formatNumber(num: number): string {
  if (num >= 1e9) return (num / 1e9).toFixed(1).replace(/\.0$/, '') + 'B'
  if (num >= 1e6) return (num / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'
  if (num >= 1e3) return (num / 1e3).toFixed(1).replace(/\.0$/, '') + 'k'
  return num.toString()
}

// TODO(phase-2): locale-dependent parsing; NaN on lives and premieres.
function formatViews(views: string): string {
  return formatNumber(parseInt(views.replace(/\D/g, '')))
}

function extractData(): { views: string; date: string } | false {
  const infoWrapper = document.getElementById('ytd-watch-info-text')
  if (!infoWrapper) return false

  // TODO(phase-2): throws when there is no #tooltip.
  const [fullViews, date] = infoWrapper
    .querySelector('#tooltip')!
    .innerHTML.split(' • ')
  if (!fullViews || !date) return false

  // `split` always returns at least one item.
  return { views: fullViews.trim().split(' ')[0]!, date }
}

function updateData(dataWrapper: Element): boolean {
  const data = extractData()
  if (!data) return false

  if (oldData.date === data.date && oldData.views === data.views) return true
  oldData = data

  const { views, date } = data

  // TODO(phase-2): throws when the wrapper is incomplete.
  const viewsText = dataWrapper.querySelector(
    '.yt-watch-menu-data__views-text',
  )!
  viewsText.innerHTML = formatViews(views)

  const dateText = dataWrapper.querySelector(
    '.yt-watch-menu-data__date-text',
  )!
  dateText.innerHTML = date

  return true
}

function createData(topRow: Element | null): boolean {
  try {
    const existingDataWrapper = document.querySelector('.yt-watch-menu-data')
    if (existingDataWrapper) return updateData(existingDataWrapper)
  } catch (error) {
    logger.debug('watch menu: update failed', error)
  }

  const infoWrapper = document.getElementById('ytd-watch-info-text')
  if (!topRow || !infoWrapper) return false

  const data = extractData()
  if (!data) return false
  const { views, date } = data

  const dataWrapper = document.createElement('div')
  dataWrapper.classList.add('yt-watch-menu-data')

  const viewsWrapper = document.createElement('div')
  viewsWrapper.classList.add('yt-watch-menu-data__views')

  const viewsWrapperIcon = document.createElement('img')
  viewsWrapperIcon.src = icons.views()
  viewsWrapper.appendChild(viewsWrapperIcon)

  const viewsWrapperText = document.createElement('p')
  viewsWrapperText.classList.add('yt-watch-menu-data__views-text')
  viewsWrapperText.innerHTML = formatViews(views)
  viewsWrapper.appendChild(viewsWrapperText)

  const dateWrapper = document.createElement('div')
  dateWrapper.classList.add('yt-watch-menu-data__date')

  const dateWrapperIcon = document.createElement('img')
  dateWrapperIcon.src = icons.calendar()
  dateWrapper.appendChild(dateWrapperIcon)

  const dateWrapperText = document.createElement('p')
  dateWrapperText.classList.add('yt-watch-menu-data__date-text')
  dateWrapperText.innerHTML = date
  dateWrapper.appendChild(dateWrapperText)

  dataWrapper.appendChild(viewsWrapper)
  dataWrapper.appendChild(dateWrapper)
  topRow.insertBefore(dataWrapper, topRow.lastChild)

  infoWrapper.classList.add('yt-watch-info-text')
  const infoWrapperObserver = new MutationObserver(() => {
    updateData(dataWrapper)
  })
  infoWrapperObserver.observe(infoWrapper, { childList: true, subtree: true })

  return true
}

function mountWatchMenu(): boolean {
  try {
    return createData(document.getElementById('top-row'))
  } catch (error) {
    logger.debug('watch menu', error)
    return false
  }
}

export default defineFeature({
  name: 'watch-menu',
  routes: ['watch'],
  mount: mountWatchMenu,
})
