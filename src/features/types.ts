import type { PageRoute, Route } from '../youtube/routes'

export interface FeatureContext {
  signal: AbortSignal
  route: Route
}

export interface Feature {
  name: string
  routes: readonly PageRoute[] | 'all'
  /** Returns `false` when the page is not ready, so the router tries again. */
  mount(context: FeatureContext): boolean
  onNavigate?(): void
}

export function defineFeature(feature: Feature): Feature {
  return feature
}
