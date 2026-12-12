import { icons } from '../../utils/assets'
import { q } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'

const STICKY = 'data-ytr-sticky'
const BUTTON = 'data-ytr-sticky-player'
const PROBE = { silent: true } as const
const LAYOUTS_WITHOUT_STICKY = ['theater', 'fullscreen']
const PENDING_SESSION_TIMEOUT_MS = 2000

interface StickySession {
  controller: AbortController
  watchPage: Element
  host: Element
  applied: Element[] | null
}

interface Mount {
  signal: AbortSignal
  button: HTMLButtonElement | null
  stopWaiting: (() => void) | null
}

let session: StickySession | null = null
let mounted: Mount | null = null

function isWatchPage(): boolean {
  return location.pathname === '/watch'
}

function hasLayoutWithoutSticky(watchPage: Element): boolean {
  return LAYOUTS_WITHOUT_STICKY.some((name) => watchPage.hasAttribute(name))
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

function findStickyParts(watchPage: Element, host: Element) {
  const wrapper = q('player.primaryInner', watchPage, PROBE)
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
  const parts = findStickyParts(watchPage, host)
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
  }, { once: true })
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
  const waiting = new MutationObserver(() => {
    if (watchPage.hasAttribute('fullscreen')) {
      waiting.disconnect()
      abandonIfStillPending(current)
    } else if (applySticky(current)) {
      waiting.disconnect()
    }
  })
  waiting.observe(watchPage, { attributeFilter: LAYOUTS_WITHOUT_STICKY })
  waiting.observe(host, { childList: true, subtree: true })
  controller.signal.addEventListener('abort', () => {
    clearTimeout(giveUp)
    waiting.disconnect()
  }, { once: true })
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
    applyWhenPlayerIsReady(next)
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
  if (isPending(current)) return true

  const parts = findStickyParts(current.watchPage, current.host)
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
  if (isPending(current) || !player || hasLayoutWithoutSticky(player.watchPage)) {
    return
  }
  const next = createSession(player.watchPage, player.host)
  session = next
  if (!applySticky(next)) applyWhenPlayerIsReady(next)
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
  let node = controls
  while (node !== moviePlayer && node.parentElement) {
    node = node.parentElement
    observer.observe(node, { childList: true })
  }
}

function waitForTheaterAnchor(mount: Mount, moviePlayer: Element): void {
  const controls = q('player.rightControls', moviePlayer, PROBE)
  const waiting = new MutationObserver((mutations) => {
    if (mount.button && !mount.button.isConnected) return reconcile(mount)
    if (mutations.every((mutation) => mutation.addedNodes.length === 0)) return

    if (placeButton(mount, moviePlayer) === 'before-theater') {
      mount.stopWaiting?.()
    }
    else if (q('player.rightControls', moviePlayer, PROBE) !== controls) {
      reconcile(mount)
    }
  })

  if (controls) watchControlsReplacement(waiting, moviePlayer, controls)
  else waiting.observe(moviePlayer, { childList: true, subtree: true })
  mount.stopWaiting = () => {
    waiting.disconnect()
    mount.stopWaiting = null
  }
}

function reconcile(mount: Mount): void {
  mount.stopWaiting?.()
  moveStickyToCurrentPlayer()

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
    mounted = { signal, button: null, stopWaiting: null }
  }
  reconcile(mounted)
  return true
}

export default defineFeature({
  name: 'sticky-player',
  routes: ['watch'],
  mount: mountStickyPlayer,
})
