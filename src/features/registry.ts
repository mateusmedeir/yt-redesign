import collections from './collections'
import comments from './comments'
import searchFilters from './search-filters'
import sidebar from './sidebar'
import stickyPlayer from './sticky-player'
import subscriptions from './subscriptions'
import type { Feature } from './types'
import watchMenu from './watch-menu'
import watchTabs from './watch-tabs'

// header, channel and player-config are stylesheets only.
// Watch features mount in this order.
export const features: readonly Feature[] = [
  sidebar,
  searchFilters,
  watchTabs,
  stickyPlayer,
  watchMenu,
  comments,
  subscriptions,
  collections,
]
