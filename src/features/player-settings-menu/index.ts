import { createScope, type Scope } from '../../utils/scope'
import { PROBE, q } from '../../youtube/selectors'
import { isWatchPage } from '../../youtube/watch-page'
import { defineFeature, type FeatureContext } from '../types'
import { mountSettingsMenu } from './menu'

export { addSettingsSwitch } from './menu'

interface Host {
  signal: AbortSignal
  refresh(): void
}

let mounted: Host | null = null

function createHost(signal: AbortSignal): Host {
  let menu: { scope: Scope; element: Element } | null = null

  function refresh(): void {
    const moviePlayer = isWatchPage()
      ? q('player.moviePlayer', document, PROBE)
      : null
    if (menu?.element === moviePlayer) return
    menu?.scope.dispose()
    menu = null
    if (!moviePlayer || signal.aborted) return

    const scope = createScope(signal)
    mountSettingsMenu(moviePlayer, scope.signal)
    menu = { scope, element: moviePlayer }
  }

  return { signal, refresh }
}

// TODO(phase-3): the router will abort the signal on navigation instead.
function onNavigation(): void {
  mounted?.refresh()
}

function mountPlayerSettingsMenu({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false
  if (!q('player.moviePlayer', document, PROBE)) return false

  document.addEventListener('yt-navigate-finish', onNavigation, { signal })
  if (mounted?.signal !== signal) mounted = createHost(signal)
  mounted.refresh()
  return true
}

export default defineFeature({
  name: 'player-settings-menu',
  routes: ['watch'],
  mount: mountPlayerSettingsMenu,
})
