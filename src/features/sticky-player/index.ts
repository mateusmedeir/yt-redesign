import { PROBE, q } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import { createAutoSticky } from './auto'

let mounted: { signal: AbortSignal; refresh(): void } | null = null

// TODO(phase-3): the router will abort the signal on navigation instead.
function onNavigation(): void {
  mounted?.refresh()
}

function mountStickyPlayer({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false
  if (!q('player.moviePlayer', document, PROBE)) return false

  // The router mounts again on every watch URL; the same listener is added once.
  document.addEventListener('yt-navigate-finish', onNavigation, { signal })

  if (mounted?.signal !== signal) {
    mounted = { signal, ...createAutoSticky(signal) }
  }
  mounted.refresh()
  return true
}

export default defineFeature({
  name: 'sticky-player',
  routes: ['watch'],
  mount: mountStickyPlayer,
})
