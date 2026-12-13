import { icons } from '../../utils/assets'
import { hasAddedNodes, observeAncestors, observeUntil } from '../../utils/observe'
import { PROBE, q } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import { createAutoSticky, type AutoSticky } from './auto'
import { isFullBleed, LAYOUT_ATTRIBUTES } from './layout'

const STICKY = 'data-ytr-sticky'
const BUTTON = 'data-ytr-sticky-player'
const THEATER_HEIGHT = '--ytr-theater-sticky-height'
const GAP = '--ytr-sticky-gap'
const PENDING_SESSION_TIMEOUT_MS = 2000

type Variant = 'normal' | 'theater'
type Origin = 'manual' | 'auto'

interface StickySession {
  controller: AbortController
  watchPage: Element
  host: Element
  variant: Variant
  origin: Origin
  applied: [string, HTMLElement][] | null
}

interface Mount {
  signal: AbortSignal
  button: HTMLButtonElement | null
  stopWaiting: (() => void) | null
  auto: AutoSticky
}

let session: StickySession | null = null
let mounted: Mount | null = null

function isWatchPage(): boolean {
  return location.pathname === '/watch'
}

function variantFor(watchPage: Element): Variant {
  return isFullBleed(watchPage) ? 'theater' : 'normal'
}

function stickyButtons(): NodeListOf<HTMLButtonElement> {
  return document.querySelectorAll(`[${BUTTON}]`)
}

function isPending(current: StickySession): boolean {
  return current.applied === null
}

function isPressed(): boolean {
  return session !== null && !isPending(session)
}

function showPressed(pressed: boolean): void {
  stickyButtons().forEach((button) =>
    button.setAttribute('aria-pressed', String(pressed)),
  )
}

function findNormalParts(watchPage: Element, host: Element) {
  const wrapper = q<HTMLElement>('player.primaryInner', watchPage, PROBE)
  const container = q<HTMLElement>('player.container', host, PROBE)
  const containerInner = q<HTMLElement>('player.containerInner', host, PROBE)
  const video = q<HTMLElement>('player.video', host, PROBE)
  if (!wrapper || !container || !containerInner || !video) return null

  return {
    wrapper,
    player: host as HTMLElement,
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

function findStickyParts(current: StickySession) {
  return current.variant === 'theater'
    ? findTheaterParts(current.watchPage)
    : findNormalParts(current.watchPage, current.host)
}
function findPlayer() {
  const watchPage = q('player.watchPage', document, PROBE)
  const host = q('player.host', document, PROBE)
  return watchPage && host ? { watchPage, host } : null
}

function createSession(
  watchPage: Element,
  host: Element,
  origin: Origin,
): StickySession {
  return {
    controller: new AbortController(),
    watchPage,
    host,
    variant: variantFor(watchPage),
    origin,
    applied: null,
  }
}

function measureOriginal(element: HTMLElement): number {
  const marks = session?.applied ?? []
  const variables = [THEATER_HEIGHT, GAP].flatMap((name) =>
    marks.flatMap(([, marked]) => {
      const value = marked.style.getPropertyValue(name)
      return value ? [{ marked, name, value }] : []
    }),
  )
  marks.forEach(([, marked]) => marked.removeAttribute(STICKY))
  variables.forEach(({ marked, name }) => marked.style.removeProperty(name))
  const height = element.offsetHeight
  marks.forEach(([role, marked]) => marked.setAttribute(STICKY, role))
  variables.forEach(({ marked, name, value }) =>
    marked.style.setProperty(name, value),
  )
  return height
}

function videoRatio(video: HTMLVideoElement, player: HTMLElement): number {
  if (video.videoWidth && video.videoHeight) {
    return video.videoWidth / video.videoHeight
  }
  return player.offsetWidth / player.offsetHeight
}

function sizeTheater(current: StickySession, wrapper: HTMLElement): void {
  const column = q<HTMLElement>('player.primaryInner', current.watchPage, PROBE)
  const player = q<HTMLElement>('player.moviePlayer', wrapper, PROBE)
  const video = q<HTMLVideoElement>('player.video', wrapper, PROBE)
  if (!column || !player || !video) return

  const theaterHeight = measureOriginal(wrapper)
  if (!current.watchPage.hasAttribute('theater')) {
    wrapper.style.setProperty(THEATER_HEIGHT, `${theaterHeight}px`)
    return
  }
  const height = Math.round(column.clientWidth / videoRatio(video, player))
  if (!Number.isFinite(height) || height <= 0) return
  wrapper.style.setProperty(
    THEATER_HEIGHT,
    `${Math.min(height, theaterHeight || height)}px`,
  )
}

// An automatic pin happens mid-scroll: keeping the flow height avoids a content jump.
function keepFlowHeight(element: HTMLElement): void {
  const original = measureOriginal(element)
  element.style.removeProperty(GAP)
  const gap = Math.max(0, original - element.offsetHeight)
  element.style.setProperty(GAP, `${gap}px`)
}

function fitSticky(current: StickySession): void {
  if (!current.applied) return
  const marked = Object.fromEntries(current.applied)
  const sticky = marked['theater-wrapper'] ?? marked['player']!
  if (current.variant === 'theater') sizeTheater(current, sticky)
  if (current.origin === 'auto') keepFlowHeight(sticky)
}

function layoutOf(watchPage: Element): string {
  return LAYOUT_ATTRIBUTES.filter((name) => watchPage.hasAttribute(name)).join()
}

function keepFitting(current: StickySession): void {
  const { signal } = current.controller
  const fit = () => fitSticky(current)
  const column = q('player.primaryInner', current.watchPage, PROBE)
  const video = current.applied?.find(([role]) => role.endsWith('video'))?.[1]
  const layoutWhenPinned = layoutOf(current.watchPage)
  let windowResized = false
  const onWindowResize = () => {
    windowResized = true
    fit()
  }
  const resize = new ResizeObserver(fit)
  if (column) resize.observe(column)
  signal.addEventListener('abort', () => resize.disconnect(), { once: true })
  window.addEventListener('resize', onWindowResize, { signal })
  // YouTube may have sized the video for the pinned box; it remeasures on resize.
  signal.addEventListener(
    'abort',
    () => {
      if (windowResized || layoutOf(current.watchPage) !== layoutWhenPinned) {
        window.dispatchEvent(new Event('resize'))
      }
    },
    { once: true },
  )
  video?.addEventListener('loadedmetadata', fit, { signal })
  fit()
}

function onLayoutChange(current: StickySession): void {
  if (session !== current) return
  if (current.watchPage.hasAttribute('fullscreen')) return exitStickyPlayer()
  if (variantFor(current.watchPage) === current.variant) return

  exitStickyPlayer()
  if (current.origin === 'manual') enterStickyPlayer()
}

function applySticky(current: StickySession): boolean {
  const { watchPage } = current
  if (watchPage.hasAttribute('fullscreen')) return false
  if (variantFor(watchPage) !== current.variant) return false
  const parts = findStickyParts(current)
  if (!parts) return false

  const marked: [string, HTMLElement][] = Object.entries(parts)
  marked.forEach(([role, element]) => element.setAttribute(STICKY, role))
  current.applied = marked
  showPressed(true)

  observeUntil(
    (observer) =>
      observer.observe(watchPage, { attributeFilter: LAYOUT_ATTRIBUTES }),
    () => {
      onLayoutChange(current)
      return false
    },
    current.controller.signal,
  )

  current.controller.signal.addEventListener('abort', () => {
    // YouTube moves these elements around, so a new query could miss them.
    marked.forEach(([, element]) => {
      element.removeAttribute(STICKY)
      element.style.removeProperty(THEATER_HEIGHT)
      element.style.removeProperty(GAP)
      if (element.getAttribute('style') === '') element.removeAttribute('style')
    })
    showPressed(false)
  }, { once: true })
  keepFitting(current)
  return true
}

function abandonIfStillPending(current: StickySession): void {
  if (session === current && isPending(current)) exitStickyPlayer()
}

function applyWhenPlayerIsReady(current: StickySession): void {
  const { watchPage, host, controller } = current
  const giveUp = setTimeout(
    () => abandonIfStillPending(current),
    PENDING_SESSION_TIMEOUT_MS,
  )
  observeUntil(
    (observer) => {
      observer.observe(watchPage, { attributeFilter: LAYOUT_ATTRIBUTES })
      observer.observe(host, { childList: true, subtree: true })
      const fullBleed = q('player.theaterFullBleed', watchPage, PROBE)
      if (fullBleed && current.variant === 'theater') {
        observer.observe(fullBleed, { childList: true, subtree: true })
      }
    },
    () => {
      onLayoutChange(current)
      if (session !== current) return true
      return applySticky(current)
    },
    controller.signal,
  )
  controller.signal.addEventListener('abort', () => clearTimeout(giveUp), {
    once: true,
  })
}

function startSession(next: StickySession): void {
  session = next
  if (applySticky(next)) return
  if (next.variant === 'theater') applyWhenPlayerIsReady(next)
  else session = null
}

export function isStickyPlayerOn(): boolean {
  return session !== null
}

export function enterStickyPlayer(origin: Origin = 'manual'): void {
  if (session) {
    if (origin === 'manual') session.origin = origin
    return
  }
  if (!isWatchPage()) return

  const player = findPlayer()
  if (!player || player.watchPage.hasAttribute('fullscreen')) return

  startSession(createSession(player.watchPage, player.host, origin))
}

export function exitStickyPlayer(): void {
  const current = session
  session = null
  current?.controller.abort()
}

function isBoundToPlayer(
  current: StickySession,
  player: ReturnType<typeof findPlayer>,
): boolean {
  if (
    player?.watchPage !== current.watchPage ||
    player.host !== current.host
  ) {
    return false
  }
  if (variantFor(current.watchPage) !== current.variant) return false
  if (isPending(current)) return true

  const parts = findStickyParts(current)
  return (
    parts !== null &&
    Object.values(parts).every(
      (element, index) => element === current.applied?.[index]?.[1],
    )
  )
}

function moveStickyToCurrentPlayer(): void {
  const current = session
  if (!current) return
  const player = findPlayer()
  if (isBoundToPlayer(current, player)) return

  exitStickyPlayer()
  const samePlayer = player?.host === current.host
  if (!player || (isPending(current) && !samePlayer)) return
  if (player.watchPage.hasAttribute('fullscreen')) return

  const next = createSession(player.watchPage, player.host, current.origin)
  session = next
  if (!applySticky(next)) applyWhenPlayerIsReady(next)
}

export function toggleStickyPlayer(): void {
  if (!isStickyPlayerOn()) return enterStickyPlayer()
  exitStickyPlayer()
  mounted?.auto.noteManualExit()
}

function createButton(signal: AbortSignal): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'ytr-sticky-player ytp-button'
  button.setAttribute(BUTTON, '')
  button.setAttribute('aria-label', 'Sticky player (s)')
  button.title = 'Sticky (s)'

  const icon = document.createElement('img')
  icon.className = 'ytr-sticky-player__icon'
  icon.src = icons.stickyPlayer()
  icon.alt = ''
  button.append(icon)

  button.addEventListener('click', toggleStickyPlayer, { signal })
  return button
}

type Placement = 'before-theater' | 'before-fullscreen' | 'unplaced'

function placeButton(mount: Mount, moviePlayer: Element): Placement {
  const theaterButton = q('player.theaterButton', moviePlayer, PROBE)
  const anchor =
    theaterButton ?? q('player.fullscreenButton', moviePlayer, PROBE)
  if (!anchor) {
    mount.button = null
    return 'unplaced'
  }

  const button = stickyButtons()[0] ?? createButton(mount.signal)
  button.setAttribute('aria-pressed', String(isPressed()))
  if (button.nextElementSibling !== anchor) anchor.before(button)
  mount.button = button
  return theaterButton ? 'before-theater' : 'before-fullscreen'
}

function watchControlsReplacement(
  observer: MutationObserver,
  moviePlayer: Element,
  controls: Element,
): void {
  observer.observe(controls, { childList: true, subtree: true })
  observeAncestors(observer, controls, moviePlayer)
}

function waitForTheaterAnchor(mount: Mount, moviePlayer: Element): void {
  const controls = q('player.rightControls', moviePlayer, PROBE)
  const stop = observeUntil(
    (observer) => {
      if (controls) watchControlsReplacement(observer, moviePlayer, controls)
      else observer.observe(moviePlayer, { childList: true, subtree: true })
    },
    (records) => {
      if (mount.button && !mount.button.isConnected) {
        reconcile(mount)
        return false
      }
      if (!hasAddedNodes(records)) return false

      if (placeButton(mount, moviePlayer) === 'before-theater') {
        mount.stopWaiting?.()
        return false
      }
      if (q('player.rightControls', moviePlayer, PROBE) !== controls) {
        reconcile(mount)
      }
      return false
    },
    mount.signal,
  )
  mount.stopWaiting = () => {
    stop()
    mount.stopWaiting = null
  }
}

function reconcile(mount: Mount): void {
  mount.stopWaiting?.()
  moveStickyToCurrentPlayer()
  mount.auto.refresh()

  const moviePlayer = q('player.moviePlayer', document, PROBE)
  if (moviePlayer && placeButton(mount, moviePlayer) !== 'before-theater') {
    waitForTheaterAnchor(mount, moviePlayer)
  }
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || target.matches('input, textarea, select')
}

function onShortcut(event: KeyboardEvent): void {
  if (event.code !== 'KeyS') return
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  if (event.isComposing || event.repeat || isEditable(event.target)) return
  if (!isWatchPage()) return
  toggleStickyPlayer()
}

// TODO(phase-3): the router will abort the signal on navigation instead.
function onNavigation(): void {
  if (!mounted) return
  if (isWatchPage()) {
    // YouTube may swap the player after the router has already mounted.
    reconcile(mounted)
  } else {
    exitStickyPlayer()
    mounted.stopWaiting?.()
    mounted.auto.refresh()
  }
}

function teardown(): void {
  exitStickyPlayer()
  mounted?.stopWaiting?.()
  mounted = null
  stickyButtons().forEach((button) => button.remove())
}

function mountStickyPlayer({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false
  if (!q('player.moviePlayer', document, PROBE)) return false

  // The router mounts again on every watch URL; the same listener is added once.
  signal.addEventListener('abort', teardown)
  window.addEventListener('keydown', onShortcut, { signal })
  document.addEventListener('yt-navigate-finish', onNavigation, { signal })

  if (mounted?.signal !== signal) {
    mounted?.stopWaiting?.()
    const auto = createAutoSticky(
      {
        enter: () => enterStickyPlayer('auto'),
        exit: () => {
          if (session?.origin === 'auto') exitStickyPlayer()
        },
        measureOriginal,
      },
      signal,
    )
    mounted = { signal, button: null, stopWaiting: null, auto }
  }
  reconcile(mounted)
  return true
}

export default defineFeature({
  name: 'sticky-player',
  routes: ['watch'],
  mount: mountStickyPlayer,
})
