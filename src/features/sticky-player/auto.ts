import {
  readAutoStickyPlayer,
  watchAutoStickyPlayer,
  writeAutoStickyPlayer,
} from '../../storage/auto-sticky-player'
import { icons } from '../../utils/assets'
import { observeUntil } from '../../utils/observe'
import { createScope, type Scope } from '../../utils/scope'
import { isWatchPage } from '../../youtube/routes'
import { PROBE, q } from '../../youtube/selectors'
import { addSettingsSwitch } from '../player-settings-menu'
import { isFullBleed, isFullscreen, LAYOUT_ATTRIBUTES } from './layout'
import { createPin, type Pin } from './pin'
import { watchSlot } from './slot-watcher'

const MINIPLAYER_ACTIVE = 'miniplayer-is-active'

interface Watched {
  scope: Scope
  element: Element
}

export function createAutoSticky(signal: AbortSignal): { refresh(): void } {
  let enabled = false
  let chosen = false
  let scrolled = 0
  let url = location.href
  let pin: Pin | null = null
  let stopWaiting: (() => void) | null = null
  let slot: Watched | null = null
  let layout: (Watched & { app: Element | null }) | null = null

  function unpin(): void {
    stopWaiting?.()
    stopWaiting = null
    pin?.release()
    pin = null
  }

  function tryPin(scope: Scope): boolean {
    const watchPage = q('player.watchPage', document, PROBE)
    pin ??= watchPage && createPin(watchPage, scope.signal)
    pin?.scrollTo(scrolled)
    return pin !== null
  }

  // The layout changes before YouTube has moved the player into its new box.
  function pinWhenReady(scope: Scope, element: Element): void {
    if (stopWaiting || tryPin(scope)) return

    stopWaiting = observeUntil(
      (observer) =>
        observer.observe(element, { childList: true, subtree: true }),
      () => {
        const pinned = tryPin(scope)
        if (pinned) stopWaiting = null
        return pinned
      },
      scope.signal,
    )
  }

  function followScroll(scope: Scope, element: Element): void {
    if (scrolled <= 0) unpin()
    else if (pin) pin.scrollTo(scrolled)
    else pinWhenReady(scope, element)
  }

  function stopWatchingSlot(): void {
    if (!slot) return
    unpin()
    slot.scope.dispose()
    slot = null
    scrolled = 0
  }

  function findSlot(): HTMLElement | null {
    if (!enabled || !isWatchPage()) return null
    const watchPage = q('player.watchPage', document, PROBE)
    const app = q('player.app', document, PROBE)
    if (!watchPage || isFullscreen(watchPage)) return null
    if (app?.hasAttribute(MINIPLAYER_ACTIVE)) return null

    return isFullBleed(watchPage)
      ? q<HTMLElement>('player.theaterFullBleed', watchPage, PROBE)
      : q<HTMLElement>('player.host', document, PROBE)
  }

  function syncSlot(): void {
    const element = findSlot()
    if (element && slot?.element === element) {
      if (pin && !pin.isCurrent()) unpin()
      followScroll(slot.scope, element)
      return
    }
    stopWatchingSlot()
    if (!element) return

    const scope = createScope(signal)
    slot = { scope, element }
    watchSlot({
      element,
      signal: scope.signal,
      onScroll: (scrolledPast) => {
        scrolled = scrolledPast
        followScroll(scope, element)
      },
    })
  }

  function syncLayoutObserver(): void {
    const watchPage = q('player.watchPage', document, PROBE)
    const app = q('player.app', document, PROBE)
    if (layout?.element === watchPage && layout?.app === app) return
    layout?.scope.dispose()
    layout = null
    if (!watchPage) return

    const scope = createScope(signal)
    observeUntil(
      (observer) => {
        observer.observe(watchPage, { attributeFilter: LAYOUT_ATTRIBUTES })
        if (app) observer.observe(app, { attributeFilter: [MINIPLAYER_ACTIVE] })
      },
      () => {
        syncSlot()
        pin?.fit()
        return false
      },
      scope.signal,
    )
    layout = { scope, element: watchPage, app }
  }

  function refresh(): void {
    if (signal.aborted) return
    if (url !== location.href) {
      url = location.href
      stopWatchingSlot()
    }
    syncLayoutObserver()
    syncSlot()
  }

  function setEnabled(next: boolean): void {
    if (next === enabled) return
    enabled = next
    menuSwitch.show(enabled)
    refresh()
  }

  function toggle(): void {
    chosen = true
    setEnabled(!enabled)
    void writeAutoStickyPlayer(enabled)
  }

  const menuSwitch = addSettingsSwitch(
    {
      hook: 'data-ytr-auto-sticky',
      label: 'stickyOnScroll',
      icon: icons.settingsSticky,
      order: 12,
      onToggle: toggle,
    },
    signal,
  )
  menuSwitch.show(enabled)

  watchAutoStickyPlayer((next) => {
    chosen = true
    setEnabled(next)
  }, signal)
  void readAutoStickyPlayer().then((stored) => {
    if (!chosen) setEnabled(stored)
  })

  return { refresh }
}
