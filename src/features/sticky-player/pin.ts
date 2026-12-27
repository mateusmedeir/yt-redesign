import { removeStyleProperty } from '../../utils/dom'
import { removeHook, setHook } from '../../utils/hooks'
import { createScope, type Scope } from '../../utils/scope'
import { PROBE, q } from '../../youtube/selectors'
import { isFullBleed, isTheater, LAYOUT_ATTRIBUTES } from './layout'

const STICKY = 'data-ytr-sticky'
const BOX_HEIGHT = '--ytr-sticky-box-height'
const SPACER = 'data-ytr-sticky-spacer'
const COMPACT_HEIGHT = 262

type Parts = [role: string, element: HTMLElement][]

export interface Pin {
  isCurrent(): boolean
  scrollTo(scrolledPast: number): void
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

function describeLayout(watchPage: Element): string {
  return LAYOUT_ATTRIBUTES.filter((name) => watchPage.hasAttribute(name)).join()
}

function computeCompactHeight(
  watchPage: Element,
  parts: Parts,
  original: number,
): number {
  const shrinks =
    isTheater(watchPage) || parts.some(([role]) => role === 'player')
  return shrinks
    ? Math.min(COMPACT_HEIGHT, original || COMPACT_HEIGHT)
    : original
}

function isVideoUndersized(
  video: HTMLElement | undefined,
  sticky: HTMLElement,
): boolean {
  const box = q<HTMLElement>('player.moviePlayer', sticky, PROBE)
  if (!video || !box) return false
  if (!video.style.width.endsWith('px') || !video.style.height.endsWith('px')) {
    return false
  }
  const width = parseFloat(video.style.width)
  const height = parseFloat(video.style.height)
  if (!(width > 0 && height > 0 && box.clientWidth > 0 && box.clientHeight > 0)) {
    return false
  }
  return width < box.clientWidth - 1 && height < box.clientHeight - 1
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
  const video = parts.find(([role]) => role.endsWith('video'))?.[1]
  const videoStyleWhenPinned = video?.getAttribute('style') ?? null
  let original = sticky.offsetHeight
  let compact = computeCompactHeight(watchPage, parts, original)
  let scrolled = 0
  let windowResized = false
  const spacer = document.createElement('div')
  setHook(spacer, SPACER)
  spacer.setAttribute('aria-hidden', 'true')

  const mark = () =>
    parts.forEach(([role, element]) => setHook(element, STICKY, role))
  const unmark = () => {
    parts.forEach(([, element]) => removeHook(element, STICKY))
    removeStyleProperty(sticky, BOX_HEIGHT)
  }
  const applyHeight = () => {
    const height = Math.max(compact, original - scrolled)
    sticky.style.setProperty(BOX_HEIGHT, `${height}px`)
    spacer.style.height = `${original - height}px`
  }

  function fit(): void {
    if (scope.signal.aborted) return
    unmark()
    original = sticky.offsetHeight
    mark()
    compact = computeCompactHeight(watchPage, parts, original)
    applyHeight()
  }

  applyHeight()
  mark()
  sticky.after(spacer)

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
  video?.addEventListener('loadedmetadata', fit, { signal: scope.signal })

  scope.cleanups.push(() => {
    resize.disconnect()
    // YouTube moves these elements around, so a new query could miss them.
    unmark()
    spacer.remove()
    // YouTube may have sized the video for the pinned box; it remeasures on resize.
    const videoResized =
      (video?.getAttribute('style') ?? null) !== videoStyleWhenPinned
    if (
      windowResized ||
      videoResized ||
      isVideoUndersized(video, sticky) ||
      describeLayout(watchPage) !== layoutWhenPinned
    ) {
      window.dispatchEvent(new Event('resize'))
    }
  })

  return {
    isCurrent: () => partsMatch(findParts(watchPage), parts),
    scrollTo: (scrolledPast) => {
      scrolled = scrolledPast
      applyHeight()
    },
    fit,
    release: scope.dispose,
  }
}
