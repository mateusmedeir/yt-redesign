import arrowDown from '../assets/icons/arrow-down-icon.svg?raw'
import calendar from '../assets/icons/calendar-icon.svg?raw'
import check from '../assets/icons/check-icon.svg?raw'
import collectionsActive from '../assets/icons/collections-a-icon.svg?raw'
import collections from '../assets/icons/collections-icon.svg?raw'
import comments from '../assets/icons/comments-icon.svg?raw'
import deleteIcon from '../assets/icons/delete-icon.svg?raw'
import exploreActive from '../assets/icons/explore-a-icon.svg?raw'
import explore from '../assets/icons/explore-icon.svg?raw'
import stickyPlayer from '../assets/icons/sticky-player-icon.svg?raw'
import subscriptionsActive from '../assets/icons/subscriptions-a-icon.svg?raw'
import subscriptions from '../assets/icons/subscriptions-icon.svg?raw'
import verified from '../assets/icons/verified-icon.svg?raw'
import views from '../assets/icons/views-icon.svg?raw'
import x from '../assets/icons/x-icon.svg?raw'

// Chromium logs "Unsafe attempt to load URL" for an extension SVG shown by YouTube.
const dataUrl = (svg: string) => {
  const url = `data:image/svg+xml,${encodeURIComponent(svg)}`
  return () => url
}

export const icons = {
  arrowDown: dataUrl(arrowDown),
  calendar: dataUrl(calendar),
  check: dataUrl(check),
  collections: dataUrl(collections),
  collectionsActive: dataUrl(collectionsActive),
  comments: dataUrl(comments),
  delete: dataUrl(deleteIcon),
  explore: dataUrl(explore),
  exploreActive: dataUrl(exploreActive),
  stickyPlayer: dataUrl(stickyPlayer),
  subscriptions: dataUrl(subscriptions),
  subscriptionsActive: dataUrl(subscriptionsActive),
  verified: dataUrl(verified),
  views: dataUrl(views),
  x: dataUrl(x),
}
