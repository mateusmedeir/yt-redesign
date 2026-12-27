import { logger } from '../../utils/logger'
import { PROBE, q, qAll } from '../../youtube/selectors'
import { defineFeature, type FeatureContext } from '../types'
import { mountCollectionsHeader } from './header'
import { renderCollectionsList } from './list'
import {
  type ChannelData,
  collectionsState,
  readStoredCollections,
} from './state'

function updateSubscribedChannels(): boolean {
  const wrapper = q('collections.page', document, PROBE)
  if (!wrapper) return false

  const channels = qAll('collections.channelCard', wrapper, PROBE)

  collectionsState.subscribedChannelsElements = channels
  if (!collectionsState.subscribedChannelsElements.length) return false

  const nextSubscribedChannels: Record<string, ChannelData> = {}
  let hasImg = false

  for (const element of collectionsState.subscribedChannelsElements) {
    const name = q('collections.channelName', element, PROBE)?.textContent?.trim()
    const subscribers = q('collections.channelSubscribers', element, PROBE)?.textContent?.trim()
    const img =
      q<HTMLImageElement>('collections.channelAvatar', element, PROBE)?.src ?? ''
    const url = q<HTMLAnchorElement>('collections.channelLink', element, PROBE)?.href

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

  const wrapper = q('collections.page', document, PROBE)
  if (!wrapper) return false

  if (!updateSubscribedChannels()) return false

  return (
    mountCollectionsHeader(wrapper, signal) &&
    renderCollectionsList(wrapper, false, signal)
  )
}

export default defineFeature({
  name: 'collections',
  routes: ['collections'],
  mount: mountCollectionsPage,
})
