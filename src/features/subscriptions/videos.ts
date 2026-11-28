import { collectionsState } from '../collections/state'
import {
  collectionsOfChannel,
  loadChannelToCollectionsMap,
} from './channel-map'

/** Returns `true` once there is nothing left to watch for. */
function markVideos(videosWrapper: Element): boolean {
  if (!collectionsState.collections) return true

  const selectedCollection = videosWrapper.getAttribute('collection-selected')
  const videos = videosWrapper.querySelectorAll('ytd-rich-item-renderer')
  if (videos.length === 0) return false

  videos.forEach((video) => {
    let channelName = video.querySelector(
      '.yt-lockup-view-model__metadata .yt-lockup-metadata-view-model__metadata .yt-content-metadata-view-model__metadata-row a',
    )
    if (!channelName) {
      channelName = video.querySelector(
        'ytd-channel-name yt-formatted-string a.yt-simple-endpoint',
      )
    }
    if (!channelName) return

    // TODO(phase-2): textContent of an element is never null.
    const channelNameText = channelName.textContent!.trim()
    if (!channelNameText) return

    const channelCollections = collectionsOfChannel(channelNameText)
    const collectionsName = channelCollections.join(',')
    video.setAttribute('collections', collectionsName)

    const isSelected = selectedCollection
      ? channelCollections.includes(selectedCollection)
      : true

    video.setAttribute('is-collection-selected', String(isSelected))
  })
  return false
}

let videosObserved = false

export function subscriptionsVideos(
  selectedCollection: string | null,
): boolean {
  const videosWrapper = document.querySelector(
    'ytd-browse[page-subtype="subscriptions"] #contents.ytd-rich-grid-renderer',
  )
  if (!videosWrapper) return false

  videosWrapper.classList.add('ytr-subscriptions-videos')
  videosWrapper.setAttribute('collection-selected', selectedCollection || '')
  videosWrapper.setAttribute(
    'is-collection-selected',
    String(!!selectedCollection),
  )

  if (videosObserved) {
    markVideos(videosWrapper)

    return true
  }

  videosObserved = true

  loadChannelToCollectionsMap()

  const videosObserver = new MutationObserver(() => {
    if (markVideos(videosWrapper)) {
      videosObserver.disconnect()
    }
  })

  videosObserver.observe(videosWrapper, {
    childList: true,
    subtree: true,
  })
  return true
}
