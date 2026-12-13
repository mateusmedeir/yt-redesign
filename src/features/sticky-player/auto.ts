import {
  readAutoStickyPlayer,
  watchAutoStickyPlayer,
  writeAutoStickyPlayer,
} from '../../storage/auto-sticky-player'
import { observeUntil } from '../../utils/observe'
import { createScope, type Scope } from '../../utils/scope'
import { PROBE, q } from '../../youtube/selectors'
import {
  isFullBleed,
  isFullscreen,
  isWatchPage,
  LAYOUT_ATTRIBUTES,
} from './layout'
import { createPin, type Pin } from './pin'
import { mountSettingsMenu, type SettingsMenu } from './settings-menu'
import { watchSlot } from './slot-watcher'

const MINIPLAYER_ACTIVE = 'miniplayer-is-active'

interface Watched {
  scope: Scope
  element: Element
}

export function createAutoSticky(signal: AbortSignal): { refresh(): void } {
  let enabled = false
  let chosen = false
  let away = false
  let url = location.href
  let pin: Pin | null = null
  let stopWaiting: (() => void) | null = null
  let slot: Watched | null = null
  let menu: (Watched & { settings: SettingsMenu }) | null = null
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
    pin?.shrink()
    return pin !== null
  }

  // The layout changes before YouTube has moved the player into its new box.
  function pinWhenReady(scope: Scope, element: Element): void {
    if (pin && !pin.isCurrent()) unpin()
    stopWaiting?.()
    stopWaiting = null
    if (tryPin(scope)) return

    stopWaiting = observeUntil(
      (observer) =>
        observer.observe(element, { childList: true, subtree: true }),
      () => tryPin(scope),
      scope.signal,
    )
  }

  function growBack(): void {
    stopWaiting?.()
    stopWaiting = null
    pin?.grow(unpin)
  }

  function stopWatchingSlot(): void {
    if (!slot) return
    unpin()
    slot.scope.dispose()
    slot = null
    away = false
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
      if (away) pinWhenReady(slot.scope, element)
      return
    }
    stopWatchingSlot()
    if (!element) return

    const scope = createScope(signal)
    slot = { scope, element }
    watchSlot({
      element,
      signal: scope.signal,
      onAway: () => {
        away = true
        pinWhenReady(scope, element)
      },
      onReturn: () => {
        away = false
        growBack()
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
    const observer = new MutationObserver(() => {
      syncSlot()
      pin?.fit()
    })
    observer.observe(watchPage, { attributeFilter: LAYOUT_ATTRIBUTES })
    if (app) observer.observe(app, { attributeFilter: [MINIPLAYER_ACTIVE] })
    scope.cleanups.push(() => observer.disconnect())
    layout = { scope, element: watchPage, app }
  }

  function syncMenu(): void {
    const moviePlayer = isWatchPage()
      ? q('player.moviePlayer', document, PROBE)
      : null
    if (menu?.element !== moviePlayer) {
      menu?.scope.dispose()
      menu = null
    }
    if (!moviePlayer) return

    if (!menu) {
      const scope = createScope(signal)
      const settings = mountSettingsMenu(moviePlayer, toggle, scope.signal)
      menu = { scope, element: moviePlayer, settings }
    }
    menu.settings.show(enabled)
  }

  function refresh(): void {
    if (signal.aborted) return
    if (url !== location.href) {
      url = location.href
      stopWatchingSlot()
    }
    syncLayoutObserver()
    syncMenu()
    syncSlot()
  }

  function setEnabled(next: boolean): void {
    if (next === enabled) return
    enabled = next
    refresh()
  }

  function toggle(): void {
    chosen = true
    setEnabled(!enabled)
    void writeAutoStickyPlayer(enabled)
  }

  watchAutoStickyPlayer((next) => {
    chosen = true
    setEnabled(next)
  }, signal)
  void readAutoStickyPlayer().then((stored) => {
    if (!chosen) setEnabled(stored)
  })

  return { refresh }
}
