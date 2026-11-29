import { q, type QueryOptions } from '../../youtube/selectors'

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
const DATE_OPENING_WITH_DIGITS =
  /^(?:\d{1,4}[./-]\s?\d{1,2}[./-]\s?\d|\d{4}\s?[年년])/
const HASHTAG_OR_ADDRESS = /^(?:#|https?:)/
const NUMBER_AND_MAGNITUDE =
  /\d+(?:[.,'\u00a0\u202f ]\d+)*(?:[KMB](?!\p{L})|[천만억万萬億亿])?/gu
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

function hasCount(segment: string): boolean {
  return (
    GROUPED_EXACT_COUNT.test(segment) ||
    ABBREVIATED_COUNT.test(segment) ||
    (OPENS_WITH_COUNT.test(segment) && !DATE_OPENING_WITH_DIGITS.test(segment))
  )
}

function isDate(segment: string): boolean {
  return (
    !!segment &&
    !HASHTAG_OR_ADDRESS.test(segment) &&
    !GROUPED_EXACT_COUNT.test(segment) &&
    !ABBREVIATED_COUNT.test(segment)
  )
}

function wordingOf(segment: string): string {
  return segment.replace(NUMBER_AND_MAGNITUDE, '#').replace(/\s+/g, ' ').trim()
}

function wrapsTheWordingOf(shorter: string, longer: string): boolean {
  const [before = '', after] = shorter.split('#')
  if (after === undefined || !(before || after)) return false
  return longer.startsWith(`${before}#`) && longer.endsWith(after.trim())
}

// Either side may be shortened with a magnitude word ("7 mil visualizações").
function isWordedAs(label: string, segment: string): boolean {
  const labelWording = wordingOf(label)
  const wording = wordingOf(segment)
  return (
    wording === labelWording ||
    wrapsTheWordingOf(labelWording, wording) ||
    wrapsTheWordingOf(wording, labelWording)
  )
}

function statsByLabel(segments: string[], label: string): Stats {
  const carriesCount = (segment: string) => isWordedAs(label, segment)
  return {
    views: segments.find(carriesCount) ?? '',
    date:
      segments.find((segment) => !carriesCount(segment) && isDate(segment)) ??
      '',
  }
}

function statsByShape(segments: string[]): Stats {
  const [first = '', ...rest] = segments
  return hasCount(first)
    ? { views: first, date: rest.find(isDate) ?? '' }
    : { views: '', date: segments.find(isDate) ?? '' }
}

function toStats(segments: string[], label: string): Stats {
  return hasCount(label)
    ? statsByLabel(segments, label)
    : statsByShape(segments)
}

function isText(node: Node): boolean {
  return node.nodeType === Node.TEXT_NODE
}

function isPlainSpan(node: Node): boolean {
  return (
    node instanceof Element &&
    node.localName === 'span' &&
    !Array.from(node.children).some((child) => child.localName === 'a')
  )
}

function viewCountLabel(infoText: Element): string {
  const viewCount = q('watch.viewCount', infoText, PROBE)
  return viewCount?.getAttribute('aria-label')?.trim() ?? ''
}

function tooltipSegments(infoText: Element): string[] {
  const tooltip = q('watch.infoTooltip', infoText, PROBE)
  return (tooltip?.textContent ?? '').split('•').map((part) => part.trim())
}

function visibleSegments(infoText: Element): string[] {
  const line = q('watch.infoLine', infoText, PROBE)
  return Array.from(line?.childNodes ?? [])
    .filter((node) => isText(node) || isPlainSpan(node))
    .map((node) => node.textContent?.trim() ?? '')
    .filter(Boolean)
}

// Kept with its noun: a word magnitude ("7 mil") cannot be told apart from it.
function wholeCount(views: string): string | undefined {
  return OPENS_WITH_COUNT.test(views) ? views : undefined
}

export function createStatsReader(
  metadata: Element,
): (infoText: Element) => Stats | null {
  let lastAbbreviation: { video: string | null; views: string } | null = null

  return (infoText) => {
    const video = metadata.getAttribute('video-id')
    const label = viewCountLabel(infoText)
    const visible = toStats(visibleSegments(infoText), label)
    const tooltip = toStats(tooltipSegments(infoText), label)

    const abbreviated = visible.views.match(ABBREVIATED_COUNT)?.[0]
    const fullCount = visible.views.match(GROUPED_EXACT_COUNT)?.[0]
    // YouTube may write the full count before it drops the collapsed attribute.
    const lineMayBeExpanded =
      !!fullCount || !metadata.hasAttribute('description-collapsed')
    const remembered =
      lineMayBeExpanded && lastAbbreviation?.video === video
        ? lastAbbreviation.views
        : undefined

    const views =
      abbreviated ??
      remembered ??
      fromExactCount(tooltip.views) ??
      fromExactCount(label) ??
      (fullCount ? compact(numberOf(fullCount)) : undefined) ??
      wholeCount(visible.views)
    const date = tooltip.date || visible.date
    if (!views || !date) return null

    if (abbreviated) lastAbbreviation = { video, views: abbreviated }
    return { views, date }
  }
}
