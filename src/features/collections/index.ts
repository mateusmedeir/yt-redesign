import { logger } from '../../utils/logger'
import { defineFeature, type FeatureContext } from '../types'
import { collectionsPageHeader } from './header'
import { collectionsPageList } from './list'
import {
  type ChannelData,
  collectionsState,
  readStoredCollections,
} from './state'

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

  const nextSubscribedChannels: Record<string, ChannelData> = {}
  let hasImg = false

  for (const element of collectionsState.subscribedChannelsElements) {
    const name = element
      .querySelector('#info #text-container #text')
      ?.textContent?.trim()
    const subscribers = element
      .querySelector('#metadata #video-count')
      ?.textContent?.trim()
    const img =
      element.querySelector<HTMLImageElement>('#avatar img')?.src ?? ''
    const url = element.querySelector<HTMLAnchorElement>('a#main-link')?.href

    if (!name || !subscribers || !url) {
      logger.debug('collections: channels not ready')
      return false
    }

    if (img) hasImg = true
    nextSubscribedChannels[name] = { subscribers, img, url }
  }

  if (!hasImg) return false

  collectionsState.subscribedChannels = nextSubscribedChannels
  return true
}

function mountCollectionsPage({ signal }: FeatureContext): boolean {
  if (!collectionsState.collections) {
    collectionsState.collections = readStoredCollections()
  }

  const wrapper = document.querySelector(
    "ytd-browse[page-subtype='subscriptions-channels']",
  )
  if (!wrapper) return false

  if (!updateSubscribedChannels()) return false

  return (
    collectionsPageHeader(wrapper, signal) &&
    collectionsPageList(wrapper, false, signal)
  )
}

export default defineFeature({
  name: 'collections',
  routes: ['collections'],
  mount: mountCollectionsPage,
})
