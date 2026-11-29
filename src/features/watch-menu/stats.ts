import { q, qAll, type QueryOptions } from '../../youtube/selectors'

export interface Stats {
  views: string
  date: string
}

const PROBE: QueryOptions = { silent: true }

const OPENING_EXACT_COUNT =
  /^\d+(?:[.,'\u00a0\u202f ]\d{2,3}(?!\d))*(?!\d|[.,]\d|[KMB](?!\p{L})|[천만억万萬億亿])/u
const GROUPED_EXACT_COUNT =
  /(?<!\d|\d[.,])\d{1,3}(?:[.,'\u00a0\u202f ]\d{2,3}(?!\d))*[.,'\u00a0\u202f ]\d{3}(?!\d|[.,]\d|[KMB](?!\p{L})|[천만억万萬億亿])/u
const ABBREVIATED_COUNT =
  /(?<!\d|\d[.,])\d+(?:[.,]\d+)?(?:[KMB](?!\p{L})|[천만억万萬億亿])/u
const OPENS_WITH_COUNT = /^\d/
const HASHTAG_OR_ADDRESS = /^(?:#|https?:)/
const SMALLEST_COMPACTED_COUNT = 1000

function numberOf(exactCount: string): number {
  return Number(exactCount.replace(/\D/g, ''))
}

function compact(count: number): string {
  return new Intl.NumberFormat(document.documentElement.lang || undefined, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(count)
}

function exactCountIn(segment: string): string | undefined {
  return (
    segment.match(OPENING_EXACT_COUNT)?.[0] ??
    segment.match(GROUPED_EXACT_COUNT)?.[0]
  )
}

function fromExactCount(segment: string): string | undefined {
  const exactCount = exactCountIn(segment)
  if (!exactCount) return undefined
  const count = numberOf(exactCount)
  return count < SMALLEST_COMPACTED_COUNT ? segment : compact(count)
}

function isDate(segment: string): boolean {
  return (
    !!segment &&
    !HASHTAG_OR_ADDRESS.test(segment) &&
    !GROUPED_EXACT_COUNT.test(segment) &&
    !ABBREVIATED_COUNT.test(segment)
  )
}

function toStats([views = '', ...rest]: string[]): Stats {
  return { views, date: rest.find(isDate) ?? '' }
}

function isLink(segment: Element): boolean {
  return Array.from(segment.children).some((child) => child.localName === 'a')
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
      .filter((segment) => !isLink(segment))
      .map((segment) => segment.textContent?.trim() ?? '')
      .filter(Boolean),
  )
}

// Kept with its noun: a word magnitude ("7 mil") cannot be told apart from it.
function wholeCount(views: string): string | undefined {
  return OPENS_WITH_COUNT.test(views) ? views : undefined
}

export function createStatsReader(
  metadata: Element,
): (infoText: Element) => Stats | null {
  let lastCollapsed: {
    video: string | null
    views: string
    abbreviatedByYouTube: boolean
  } | null = null

  return (infoText) => {
    const video = metadata.getAttribute('video-id')
    const visible = visibleLine(infoText)
    const tooltip = tooltipLine(infoText)

    const abbreviated = visible.views.match(ABBREVIATED_COUNT)?.[0]
    const fullCount = visible.views.match(GROUPED_EXACT_COUNT)?.[0]
    const remembered = lastCollapsed?.video === video ? lastCollapsed : null
    // YouTube may write the full count before it drops the collapsed attribute.
    const fullCountReplacedAbbreviation =
      !!fullCount && !!remembered?.abbreviatedByYouTube
    const showsExpandedLine =
      !metadata.hasAttribute('description-collapsed') ||
      fullCountReplacedAbbreviation

    const views =
      (showsExpandedLine ? remembered?.views : undefined) ??
      abbreviated ??
      fromExactCount(tooltip.views) ??
      (fullCount ? compact(numberOf(fullCount)) : undefined) ??
      wholeCount(visible.views)
    const date = tooltip.date || visible.date
    if (!views || !date) return null

    if (!showsExpandedLine) {
      lastCollapsed = { video, views, abbreviatedByYouTube: !!abbreviated }
    }
    return { views, date }
  }
}
