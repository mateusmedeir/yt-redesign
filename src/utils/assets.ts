import { browser } from '#imports'

import type { PublicPath } from 'wxt/browser'

const url = (path: PublicPath) => () => browser.runtime.getURL(path)

/** URL getters for the bundled SVGs (public/assets/). */
export const icons = {
  arrowDown: url('/assets/arrow-down-icon.svg'),
  calendar: url('/assets/calendar-icon.svg'),
  check: url('/assets/check-icon.svg'),
  collections: url('/assets/collections-icon.svg'),
  collectionsActive: url('/assets/collections-a-icon.svg'),
  comments: url('/assets/comments-icon.svg'),
  delete: url('/assets/delete-icon.svg'),
  explore: url('/assets/explore-icon.svg'),
  exploreActive: url('/assets/explore-a-icon.svg'),
  stickyPlayer: url('/assets/sticky-player-icon.svg'),
  subscriptions: url('/assets/subscriptions-icon.svg'),
  subscriptionsActive: url('/assets/subscriptions-a-icon.svg'),
  verified: url('/assets/verified-icon.svg'),
  views: url('/assets/views-icon.svg'),
  x: url('/assets/x-icon.svg'),
}
