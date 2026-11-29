import { q, qAll, type QueryOptions } from '../../youtube/selectors'

export interface Stats {
  views: string
  date: string
}

const PROBE: QueryOptions = { silent: true }

const WHOLE_EXACT_COUNT =
  /^\d+(?:[.,'\u00a0\u202f ]\d{2,3}(?!\d))*(?!\d|[.,]\d|[KMB](?!\p{L}))/u
const GROUPED_EXACT_COUNT =
  /^\d{1,3}(?:[.,'\u00a0\u202f ]\d{2,3}(?!\d))*[.,'\u00a0\u202f ]\d{3}(?!\d|[.,]\d|[KMB](?!\p{L}))/u
const ABBREVIATED_COUNT = /^\d+(?:[.,]\d+)?[KMB](?!\p{L})/u
const OPENS_WITH_COUNT = /^\d/

const compactNumber = new Intl.NumberFormat(undefined, {
  notation: 'compact',
  maximumFractionDigits: 1,
})

function compactCount(exactCount: string | undefined): string | undefined {
  if (!exactCount) return undefined
  return compactNumber.format(Number(exactCount.replace(/\D/g, '')))
}

function toStats([views = '', date = '']: string[]): Stats {
  return { views, date }
}

function tooltipLine(infoText: Element): Stats {
  const tooltip = q('watch.infoTooltip', infoText, PROBE)
  return toStats(
    (tooltip?.textContent ?? '').split('•').map((part) => part.trim()),
  )
}

function visibleLine(infoText: Element): Stats {
  return toStats(
    qAll('watch.infoSegment', infoText, PROBE)
      .map((segment) => segment.textContent?.trim() ?? '')
      .filter(Boolean),
  )
}

// Kept with its noun: a word magnitude ("7 mil") cannot be told apart from it.
function wholeCount(views: string): string | undefined {
  return OPENS_WITH_COUNT.test(views) ? views : undefined
}

export function createStatsReader(): (infoText: Element) => Stats | null {
  let lastCollapsed: { video: string | null; views: string } | null = null

  return (infoText) => {
    const metadata = q('watch.metadata', document, PROBE)
    const video = metadata?.getAttribute('video-id') ?? null
    const visible = visibleLine(infoText)
    const tooltip = tooltipLine(infoText)

    const fullCount = visible.views.match(GROUPED_EXACT_COUNT)?.[0]
    // YouTube may write the full count before it drops the collapsed attribute.
    const showsExpandedLine =
      !!fullCount || metadata?.hasAttribute('description-collapsed') === false
    const remembered =
      lastCollapsed?.video === video ? lastCollapsed.views : undefined

    const views =
      (showsExpandedLine ? remembered : undefined) ??
      visible.views.match(ABBREVIATED_COUNT)?.[0] ??
      compactCount(tooltip.views.match(WHOLE_EXACT_COUNT)?.[0]) ??
      compactCount(fullCount) ??
      wholeCount(visible.views)
    const date = tooltip.date || visible.date
    if (!views || !date) return null

    if (!showsExpandedLine) lastCollapsed = { video, views }
    return { views, date }
  }
}
