/** Routes whose features are mounted when the page is opened. */
export type PageRoute =
  | 'results'
  | 'watch'
  | 'subscriptions'
  | 'collections'
  | 'channel'

export type Route = PageRoute | 'other'

export interface FeatureContext {
  signal: AbortSignal
  route: Route
}

export interface Feature {
  name: string
  /** `'all'` features run on every DOM mutation, before routing. */
  routes: readonly PageRoute[] | 'all'
  /** Returns `false` when the page is not ready, so the router tries again. */
  mount(context: FeatureContext): boolean
}

export function defineFeature(feature: Feature): Feature {
  return feature
}
