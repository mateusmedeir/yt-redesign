import { icons } from '../../utils/assets'
import { q } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'

const STICKY = 'data-ytr-sticky'
const BUTTON = 'data-ytr-sticky-player'
const PROBE = { silent: true } as const
const LAYOUTS_WITHOUT_STICKY = ['theater', 'fullscreen']

interface StickySession {
  controller: AbortController
  isApplied: boolean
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

function applySticky(
  current: StickySession,
  watchPage: Element,
  host: Element,
): boolean {
  if (hasLayoutWithoutSticky(watchPage)) return false
  const parts = findStickyParts(host)
  if (!parts) return false

  const marked = Object.entries(parts)
  marked.forEach(([role, element]) => element.setAttribute(STICKY, role))
  current.isApplied = true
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

function applyOnceTheaterIsGone(
  current: StickySession,
  watchPage: Element,
  host: Element,
): void {
  const waiting = new MutationObserver(() => {
    if (applySticky(current, watchPage, host)) waiting.disconnect()
  })
  // YouTube drops the attribute and moves the player back asynchronously.
  waiting.observe(watchPage, { attributeFilter: LAYOUTS_WITHOUT_STICKY })
  waiting.observe(host, { childList: true, subtree: true })
  current.controller.signal.addEventListener('abort', () =>
    waiting.disconnect(),
  )
}

export function isStickyPlayerOn(): boolean {
  return session !== null
}

export function enterStickyPlayer(): void {
  if (session || !isWatchPage()) return

  const watchPage = q('player.watchPage')
  const host = q('player.host')
  if (!watchPage || !host || watchPage.hasAttribute('fullscreen')) return

  const next: StickySession = {
    controller: new AbortController(),
    isApplied: false,
  }

  if (watchPage.hasAttribute('theater')) {
    const theaterButton = q<HTMLButtonElement>('player.theaterButton')
    if (!theaterButton) return
    session = next
    applyOnceTheaterIsGone(next, watchPage, host)
    theaterButton.click()
  } else if (applySticky(next, watchPage, host)) {
    session = next
  }
}

export function exitStickyPlayer(): void {
  const current = session
  session = null
  current?.controller.abort()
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
  button.setAttribute('aria-pressed', String(session?.isApplied ?? false))
  button.title = 'Sticky (s)'

  const icon = document.createElement('img')
  icon.className = 'ytr-sticky-player__icon'
  icon.src = icons.stickyPlayer()
  icon.alt = ''
  button.append(icon)

  button.addEventListener('click', toggleStickyPlayer, { signal })
  return button
}

function insertButton(signal: AbortSignal): boolean {
  const anchor =
    q('player.theaterButton', document, PROBE) ??
    q('player.fullscreenButton', document, PROBE)
  if (!anchor?.parentElement) return false

  if (!anchor.parentElement.querySelector(`[${BUTTON}]`)) {
    anchor.parentElement.insertBefore(createButton(signal), anchor)
  }
  return true
}

function waitForControls(moviePlayer: Element, signal: AbortSignal): void {
  stopWaitingForControls?.()
  const waiting = new MutationObserver(() => {
    if (insertButton(signal)) stopWaitingForControls?.()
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
function exitWhenLeavingWatch(): void {
  if (!isWatchPage()) exitStickyPlayer()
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
  document.addEventListener('yt-navigate-finish', exitWhenLeavingWatch, {
    signal,
  })

  if (insertButton(signal)) stopWaitingForControls?.()
  else waitForControls(moviePlayer, signal)
  return true
}

export default defineFeature({
  name: 'sticky-player',
  routes: ['watch'],
  mount: mountStickyPlayer,
})
