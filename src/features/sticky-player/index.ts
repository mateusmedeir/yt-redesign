import { PROBE, q } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import { createAutoSticky } from './auto'

let mounted: { signal: AbortSignal; refresh(): void } | null = null

function mountStickyPlayer({ signal }: FeatureContext): boolean {
  if (signal.aborted) return false
  if (!q('player.moviePlayer', document, PROBE)) return false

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
