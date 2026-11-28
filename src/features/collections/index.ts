import { logger } from '../../utils/logger'
import { defineFeature } from '../types'
import { collectionsPageHeader } from './header'
import { collectionsPageList } from './list'
import { collectionsState, readStoredCollections } from './state'

function updateSubscribedChannels(): boolean {
  const wrapper = document.querySelector(
    "ytd-browse[page-subtype='subscriptions-channels']",
  )
  if (!wrapper) return false

  const channels = wrapper.querySelectorAll(
    '#grid-container.ytd-expanded-shelf-contents-renderer ytd-channel-renderer',
  )

  collectionsState.subscribedChannelsElements = Array.from(channels)
  if (!collectionsState.subscribedChannelsElements.length) return false

  let hasImg = false

  try {
    collectionsState.subscribedChannelsElements.forEach((element) => {
      // TODO(phase-2): a missing element throws, and the page is retried.
      const name = element
        .querySelector('#info #text-container #text')!
        .textContent.trim()
      const subscribers = element
        .querySelector('#metadata #video-count')!
        .textContent.trim()
      const img =
        element.querySelector<HTMLImageElement>('#avatar img')!.src
      if (img) hasImg = true
      const url = element.querySelector<HTMLAnchorElement>('a#main-link')!.href

      if (name && subscribers && url) {
        collectionsState.subscribedChannels[name] = { subscribers, img, url }
      } else {
        throw new Error('Invalid channel data')
      }
    })
  } catch (error) {
    logger.debug('collections: channels not ready', error)
    return false
  }
  if (!hasImg) return false

  return true
}

function mountCollectionsPage(): boolean {
  if (!collectionsState.collections) {
    collectionsState.collections = readStoredCollections()
  }

  const wrapper = document.querySelector(
    "ytd-browse[page-subtype='subscriptions-channels']",
  )
  if (!wrapper) return false

  if (!updateSubscribedChannels()) return false

  return collectionsPageHeader(wrapper) && collectionsPageList(wrapper)
}

export default defineFeature({
  name: 'collections',
  routes: ['collections'],
  mount: mountCollectionsPage,
})
