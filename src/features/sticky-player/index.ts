import { icons } from '../../utils/assets'
import { q } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'

const STICKY = 'data-ytr-sticky'
const BUTTON = 'data-ytr-sticky-player'
const PROBE = { silent: true } as const
const LAYOUTS_WITHOUT_STICKY = ['theater', 'fullscreen']

interface StickySession {
  controller: AbortController
  watchPage: Element
  host: Element
  /** `null` while Theater mode is still closing. */
  applied: Element[] | null
}

let session: StickySession | null = null
let stopWaitingForControls: (() => void) | null = null

function isWatchPage(): boolean {
  return location.pathname === '/watch'
}

function hasLayoutWithoutSticky(watchPage: Element): boolean {
  return LAYOUTS_WITHOUT_STICKY.some((name) => watchPage.hasAttribute(name))
}

function stickyButtons(): NodeListOf<HTMLButtonElement> {
  return document.querySelectorAll(`[${BUTTON}]`)
}

function showPressed(isPressed: boolean): void {
  stickyButtons().forEach((button) =>
    button.setAttribute('aria-pressed', String(isPressed)),
  )
}

function findStickyParts(host: Element) {
  const wrapper = q('player.primaryInner', document, PROBE)
  const container = q('player.container', host, PROBE)
  const containerInner = q('player.containerInner', host, PROBE)
  const video = q('player.video', host, PROBE)
  if (!wrapper || !container || !containerInner || !video) return null

  return {
    wrapper,
    player: host,
    container,
    'container-inner': containerInner,
    video,
  }
}

function findPlayer() {
  const watchPage = q('player.watchPage', document, PROBE)
  const host = q('player.host', document, PROBE)
  return watchPage && host ? { watchPage, host } : null
}

function createSession(watchPage: Element, host: Element): StickySession {
  return {
    controller: new AbortController(),
    watchPage,
    host,
    applied: null,
  }
}

function applySticky(current: StickySession): boolean {
  const { watchPage, host } = current
  if (hasLayoutWithoutSticky(watchPage)) return false
  const parts = findStickyParts(host)
  if (!parts) return false

  const marked = Object.entries(parts)
  marked.forEach(([role, element]) => element.setAttribute(STICKY, role))
  current.applied = marked.map(([, element]) => element)
  showPressed(true)

  const exitOnLayoutChange = new MutationObserver(() => {
    if (hasLayoutWithoutSticky(watchPage)) exitStickyPlayer()
  })
  exitOnLayoutChange.observe(watchPage, {
    attributeFilter: LAYOUTS_WITHOUT_STICKY,
  })

  current.controller.signal.addEventListener('abort', () => {
    exitOnLayoutChange.disconnect()
    // YouTube moves these elements around, so a new query could miss them.
    marked.forEach(([, element]) => element.removeAttribute(STICKY))
    showPressed(false)
  })
  return true
}

function applyOnceTheaterIsGone(current: StickySession): void {
  const waiting = new MutationObserver(() => {
    if (applySticky(current)) waiting.disconnect()
  })
  // YouTube drops the attribute and moves the player back asynchronously.
  waiting.observe(current.watchPage, {
    attributeFilter: LAYOUTS_WITHOUT_STICKY,
  })
  waiting.observe(current.host, { childList: true, subtree: true })
  current.controller.signal.addEventListener('abort', () =>
    waiting.disconnect(),
  )
}

export function isStickyPlayerOn(): boolean {
  return session !== null
}

export function enterStickyPlayer(): void {
  if (session || !isWatchPage()) return

  const player = findPlayer()
  if (!player || player.watchPage.hasAttribute('fullscreen')) return

  const next = createSession(player.watchPage, player.host)

  if (player.watchPage.hasAttribute('theater')) {
    const theaterButton = q<HTMLButtonElement>('player.theaterButton')
    if (!theaterButton) return
    session = next
    applyOnceTheaterIsGone(next)
    theaterButton.click()
  } else if (applySticky(next)) {
    session = next
  }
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
  if (!current.applied) return true

  const parts = findStickyParts(current.host)
  return (
    parts !== null &&
    Object.values(parts).every(
      (element, index) => element === current.applied?.[index],
    )
  )
}

function moveStickyToCurrentPlayer(): void {
  const current = session
  if (!current) return
  const player = findPlayer()
  if (isBoundToPlayer(current, player)) return

  exitStickyPlayer()
  if (!current.applied || !player) return
  const next = createSession(player.watchPage, player.host)
  if (applySticky(next)) session = next
}

export function toggleStickyPlayer(): void {
  if (isStickyPlayerOn()) exitStickyPlayer()
  else enterStickyPlayer()
}

function createButton(signal: AbortSignal): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'ytr-sticky-player ytp-button'
  button.setAttribute(BUTTON, '')
  button.setAttribute('aria-label', 'Sticky player (s)')
  button.setAttribute('aria-pressed', String(Boolean(session?.applied)))
  button.title = 'Sticky (s)'

  const icon = document.createElement('img')
  icon.className = 'ytr-sticky-player__icon'
  icon.src = icons.stickyPlayer()
  icon.alt = ''
  button.append(icon)

  button.addEventListener('click', toggleStickyPlayer, { signal })
  return button
}

/** `false` until the button sits before Theater, its preferred place. */
function placeButton(moviePlayer: Element, signal: AbortSignal): boolean {
  const theaterButton = q('player.theaterButton', moviePlayer, PROBE)
  const anchor =
    theaterButton ?? q('player.fullscreenButton', moviePlayer, PROBE)
  if (!anchor) return false

  const button = stickyButtons()[0] ?? createButton(signal)
  if (button.nextElementSibling !== anchor) anchor.before(button)
  return theaterButton !== null
}

function waitForTheaterAnchor(moviePlayer: Element, signal: AbortSignal): void {
  stopWaitingForControls?.()
  if (placeButton(moviePlayer, signal)) return

  const waiting = new MutationObserver((mutations) => {
    if (mutations.every((mutation) => mutation.addedNodes.length === 0)) return
    if (placeButton(moviePlayer, signal)) stopWaitingForControls?.()
  })
  waiting.observe(moviePlayer, { childList: true, subtree: true })
  stopWaitingForControls = () => {
    waiting.disconnect()
    stopWaitingForControls = null
  }
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || target.matches('input, textarea, select')
}

function onShortcut(event: KeyboardEvent): void {
  if (event.key !== 's') return
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.isComposing || event.repeat || isEditable(event.target)) return
  if (!isWatchPage()) return
  toggleStickyPlayer()
}

// TODO(phase-3): the router will abort the signal on navigation instead.
function onNavigation(): void {
  if (isWatchPage()) {
    // YouTube may swap the player after the router has already mounted.
    moveStickyToCurrentPlayer()
  } else {
    exitStickyPlayer()
    stopWaitingForControls?.()
  }
}

function teardown(): void {
  exitStickyPlayer()
  stopWaitingForControls?.()
  stickyButtons().forEach((button) => button.remove())
}

function mountStickyPlayer({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false

  const moviePlayer = q('player.moviePlayer', document, PROBE)
  if (!moviePlayer) return false

  // The router mounts again on every watch URL; the same listener is added once.
  signal.addEventListener('abort', teardown)
  window.addEventListener('keydown', onShortcut, { signal })
  document.addEventListener('yt-navigate-finish', onNavigation, { signal })

  moveStickyToCurrentPlayer()
  waitForTheaterAnchor(moviePlayer, signal)
  return true
}

export default defineFeature({
  name: 'sticky-player',
  routes: ['watch'],
  mount: mountStickyPlayer,
})
