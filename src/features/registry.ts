import channel from './channel'
import collections from './collections'
import comments from './comments'
import header from './header'
import playerSettingsMenu from './player-settings-menu'
import searchFilters from './search-filters'
import sidebar from './sidebar'
import stickyPlayer from './sticky-player'
import subscriptions from './subscriptions'
import type { Feature } from './types'
import watchMenu from './watch-menu'
import watchTabs from './watch-tabs'

// player-config is a stylesheet only.
// Watch features mount in this order.
export const features: readonly Feature[] = [
  sidebar,
  header,
  searchFilters,
  watchTabs,
  stickyPlayer,
  playerSettingsMenu,
  watchMenu,
  comments,
  subscriptions,
  collections,
  channel,
]
