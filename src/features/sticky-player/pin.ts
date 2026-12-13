import { createScope, type Scope } from '../../utils/scope'
import { PROBE, q } from '../../youtube/selectors'
import { isFullBleed, isTheater, LAYOUT_ATTRIBUTES } from './layout'

const STICKY = 'data-ytr-sticky'
const INSTANT = 'data-ytr-sticky-instant'
const BOX_HEIGHT = '--ytr-sticky-box-height'
const GAP = '--ytr-sticky-gap'
const COMPACT_HEIGHT = 262
export const TRANSITION_MS = 300

type Parts = [role: string, element: HTMLElement][]

export interface Pin {
  isCurrent(): boolean
  shrink(): void
  grow(onGrown: () => void): void
  fit(): void
  release(): void
}

function findNormalParts(watchPage: Element, host: HTMLElement) {
  const wrapper = q<HTMLElement>('player.primaryInner', watchPage, PROBE)
  const container = q<HTMLElement>('player.container', host, PROBE)
  const containerInner = q<HTMLElement>('player.containerInner', host, PROBE)
  const video = q<HTMLElement>('player.video', host, PROBE)
  if (!wrapper || !container || !containerInner || !video) return null

  return {
    wrapper,
    player: host,
    container,
    'container-inner': containerInner,
    video,
  }
}

function findTheaterParts(watchPage: Element) {
  const wrapper = q<HTMLElement>('player.theaterFullBleed', watchPage, PROBE)
  const player = wrapper && q<HTMLElement>('player.moviePlayer', wrapper, PROBE)
  const video = player && q<HTMLElement>('player.video', player, PROBE)
  if (!wrapper || !player || !video) return null

  return {
    'theater-wrapper': wrapper,
    'theater-player': player,
    'theater-video': video,
  }
}

function findParts(watchPage: Element): Parts | null {
  const host = q<HTMLElement>('player.host', document, PROBE)
  const parts = isFullBleed(watchPage)
    ? findTheaterParts(watchPage)
    : host && findNormalParts(watchPage, host)
  return parts ? Object.entries(parts) : null
}

function partsMatch(current: Parts | null, pinned: Parts): boolean {
  return (
    current !== null &&
    current.length === pinned.length &&
    current.every(([, element], index) => element === pinned[index]![1])
  )
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function describeLayout(watchPage: Element): string {
  return LAYOUT_ATTRIBUTES.filter((name) => watchPage.hasAttribute(name)).join()
}

function computeCompactHeight(
  watchPage: Element,
  parts: Parts,
  original: number,
): number {
  const byRole = Object.fromEntries(parts)
  if (byRole['player'])
    return Math.min(COMPACT_HEIGHT, original || COMPACT_HEIGHT)
  if (!isTheater(watchPage)) return original

  const column = q<HTMLElement>('player.primaryInner', watchPage, PROBE)
  const video = byRole['theater-video'] as HTMLVideoElement
  const ratio =
    video.videoWidth && video.videoHeight
      ? video.videoWidth / video.videoHeight
      : byRole['theater-player']!.offsetWidth / original
  const height = Math.round((column?.clientWidth ?? 0) / ratio)
  if (!Number.isFinite(height) || height <= 0) return original
  return Math.min(height, original || height)
}

export function createPin(watchPage: Element, signal: AbortSignal): Pin | null {
  const found = findParts(watchPage)
  if (!found) return null

  const parts: Parts = found
  const sticky = parts.find(
    ([role]) => role === 'player' || role === 'theater-wrapper',
  )![1]
  const scope: Scope = createScope(signal)
  const layoutWhenPinned = describeLayout(watchPage)
  let original = sticky.offsetHeight
  let compact = false
  let windowResized = false
  let grown: ReturnType<typeof setTimeout> | undefined

  const mark = () =>
    parts.forEach(([role, element]) => element.setAttribute(STICKY, role))
  const unmark = () => {
    parts.forEach(([, element]) => element.removeAttribute(STICKY))
    sticky.style.removeProperty(BOX_HEIGHT)
    sticky.style.removeProperty(GAP)
    if (sticky.getAttribute('style') === '') sticky.removeAttribute('style')
  }
  // The gap keeps the flow height constant, so the page never jumps.
  const setHeight = (height: number) => {
    sticky.style.setProperty(BOX_HEIGHT, `${height}px`)
    sticky.style.setProperty(GAP, `${Math.max(0, original - height)}px`)
  }
  const currentTarget = () =>
    compact ? computeCompactHeight(watchPage, parts, original) : original

  function fit(): void {
    if (scope.signal.aborted) return
    sticky.setAttribute(INSTANT, '')
    unmark()
    original = sticky.offsetHeight
    mark()
    setHeight(currentTarget())
    void sticky.offsetHeight
    sticky.removeAttribute(INSTANT)
  }

  setHeight(original)
  mark()

  const column = q<HTMLElement>('player.primaryInner', watchPage, PROBE)
  let columnWidth = column?.clientWidth
  const resize = new ResizeObserver(() => {
    if (column?.clientWidth === columnWidth) return
    columnWidth = column?.clientWidth
    fit()
  })
  if (column) resize.observe(column)
  window.addEventListener(
    'resize',
    () => {
      windowResized = true
      fit()
    },
    { signal: scope.signal },
  )
  parts
    .find(([role]) => role.endsWith('video'))?.[1]
    .addEventListener('loadedmetadata', fit, { signal: scope.signal })

  scope.cleanups.push(() => {
    clearTimeout(grown)
    resize.disconnect()
    // YouTube moves these elements around, so a new query could miss them.
    unmark()
    // YouTube may have sized the video for the pinned box; it remeasures on resize.
    if (windowResized || describeLayout(watchPage) !== layoutWhenPinned) {
      window.dispatchEvent(new Event('resize'))
    }
  })

  return {
    isCurrent: () => partsMatch(findParts(watchPage), parts),
    shrink: () => {
      clearTimeout(grown)
      if (compact) return
      compact = true
      // Flush the starting height, or there is nothing to transition from.
      void sticky.offsetHeight
      setHeight(currentTarget())
    },
    grow: (onGrown) => {
      if (!compact) return onGrown()
      compact = false
      setHeight(original)
      if (prefersReducedMotion()) return onGrown()
      grown = setTimeout(onGrown, TRANSITION_MS)
    },
    fit,
    release: scope.dispose,
  }
}
