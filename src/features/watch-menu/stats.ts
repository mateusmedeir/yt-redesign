import { q, qAll, type QueryOptions } from '../../youtube/selectors'

export interface Stats {
  views: string
  date: string
}

const PROBE: QueryOptions = { silent: true }

const WHOLE_EXACT_COUNT =
  /^\d+(?:[.,'\u00a0\u202f ]\d{2,3}(?!\d))*(?!\d|[.,]\d|[KMB](?!\p{L}))/u
const ABBREVIATED_COUNT = /^\d+(?:[.,]\d+)?[KMB](?!\p{L})/u
const STARTS_WITH_NUMBER = /^\d/

const compactNumber = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

function fromTooltip(infoText: Element): Stats | null {
  const tooltip = q('watch.infoTooltip', infoText, PROBE)
  const [views = '', date = ''] = (tooltip?.textContent ?? '')
    .split('•')
    .map((part) => part.trim())

  const exactCount = views.match(WHOLE_EXACT_COUNT)?.[0]
  if (!exactCount || !date) return null

  const count = Number(exactCount.replace(/\D/g, ''))
  return { views: compactNumber.format(count), date }
}

function fromVisibleLine(infoText: Element): Stats | null {
  const [views = '', date = ''] = qAll('watch.infoSegment', infoText, PROBE)
    .map((segment) => segment.textContent?.trim() ?? '')
    .filter(Boolean)

  // Premieres and "No views" open with words: YouTube's own line says it better.
  if (!STARTS_WITH_NUMBER.test(views) || !date) return null

  // A magnitude written as a word ("7 mil") cannot be told from the noun.
  return { views: views.match(ABBREVIATED_COUNT)?.[0] ?? views, date }
}

export function readStats(infoText: Element): Stats | null {
  return fromTooltip(infoText) ?? fromVisibleLine(infoText)
}
