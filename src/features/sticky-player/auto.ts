import {
  readAutoStickyPlayer,
  watchAutoStickyPlayer,
  writeAutoStickyPlayer,
} from '../../storage/auto-sticky-player'
import { createScope, type Scope } from '../../utils/scope'
import { PROBE, q } from '../../youtube/selectors'
import { isFullBleed, LAYOUT_ATTRIBUTES, SUSPENDING_LAYOUT } from './layout'
import { mountSettingsItem, type SettingsItem } from './settings-item'
import { watchSlot } from './slot-watcher'

const MINIPLAYER_ACTIVE = 'miniplayer-is-active'

export interface AutoStickyControls {
  enter: () => void
  exit: () => void
  measureOriginal: (element: HTMLElement) => number
}

export interface AutoSticky {
  refresh(): void
  noteManualExit(): void
}

interface Watched {
  scope: Scope
  element: Element
}

export function createAutoSticky(
  controls: AutoStickyControls,
  signal: AbortSignal,
): AutoSticky {
  let enabled = false
  let chosen = false
  let away = false
  let suppressed = false
  let url = location.href
  let slot: Watched | null = null
  let menu: (Watched & { item: SettingsItem }) | null = null
  let layout: (Watched & { app: Element | null }) | null = null

  function stopWatchingSlot(): void {
    if (!slot) return
    slot.scope.dispose()
    slot = null
    away = false
    controls.exit()
  }

  function watchedSlot(): HTMLElement | null {
    if (!enabled || location.pathname !== '/watch') return null
    const watchPage = q('player.watchPage', document, PROBE)
    const app = q('player.app', document, PROBE)
    if (!watchPage || watchPage.hasAttribute(SUSPENDING_LAYOUT)) return null
    if (app?.hasAttribute(MINIPLAYER_ACTIVE)) return null

    return isFullBleed(watchPage)
      ? q<HTMLElement>('player.theaterFullBleed', watchPage, PROBE)
      : q<HTMLElement>('player.host', document, PROBE)
  }

  function syncSlot(): void {
    const element = watchedSlot()
    if (slot?.element === element) return
    stopWatchingSlot()
    if (!element) return

    const scope = createScope(signal)
    slot = { scope, element }
    watchSlot({
      element,
      signal: scope.signal,
      measure: () => controls.measureOriginal(element),
      onAway: () => {
        away = true
        if (!suppressed) controls.enter()
      },
      onReturn: () => {
        away = false
        suppressed = false
        controls.exit()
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
    const observer = new MutationObserver(syncSlot)
    observer.observe(watchPage, { attributeFilter: LAYOUT_ATTRIBUTES })
    if (app) observer.observe(app, { attributeFilter: [MINIPLAYER_ACTIVE] })
    scope.cleanups.push(() => observer.disconnect())
    layout = { scope, element: watchPage, app }
  }

  function syncMenu(): void {
    const moviePlayer =
      location.pathname === '/watch'
        ? q('player.moviePlayer', document, PROBE)
        : null
    if (menu?.element !== moviePlayer) {
      menu?.scope.dispose()
      menu = null
    }
    if (!moviePlayer) return

    if (!menu) {
      const scope = createScope(signal)
      const item = mountSettingsItem(moviePlayer, toggle, scope.signal)
      menu = { scope, element: moviePlayer, item }
    }
    menu.item.show(enabled)
  }

  function refresh(): void {
    if (signal.aborted) return
    if (url !== location.href) {
      url = location.href
      suppressed = false
      stopWatchingSlot()
    }
    syncLayoutObserver()
    syncMenu()
    syncSlot()
  }

  function setEnabled(next: boolean): void {
    if (next === enabled) return
    enabled = next
    suppressed = false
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

  return {
    refresh,
    noteManualExit: () => {
      if (away) suppressed = true
    },
  }
}
