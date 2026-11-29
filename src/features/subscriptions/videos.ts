import { collectionsState } from '../collections/state'
import {
  collectionsOfChannel,
  loadChannelToCollectionsMap,
} from './channel-map'

// TODO(phase-3): move to src/youtube/selectors.ts.
const CHANNEL_NAME_SELECTORS = [
  'ytd-channel-name yt-formatted-string a.yt-simple-endpoint',
  '.ytLockupViewModelHost .ytContentMetadataViewModelMetadataRow a.ytAttributedStringLink',
  '.yt-lockup-view-model__metadata .yt-lockup-metadata-view-model__metadata .yt-content-metadata-view-model__metadata-row a',
] as const

function findChannelNameElement(video: Element): Element | null {
  for (const selector of CHANNEL_NAME_SELECTORS) {
    const match = video.querySelector(selector)
    if (match) return match
  }
  return null
}

function markVideos(videosWrapper: Element): void {
  if (!collectionsState.collections) return

  const selectedCollection = videosWrapper.getAttribute('collection-selected')
  const videos = videosWrapper.querySelectorAll('ytd-rich-item-renderer')
  if (videos.length === 0) return

  videos.forEach((video) => {
    const channelName = findChannelNameElement(video)
    if (!channelName) return

    const channelNameText = channelName.textContent?.trim()
    if (!channelNameText) return

    const channelCollections = collectionsOfChannel(channelNameText)
    video.setAttribute('collections', channelCollections.join(','))

    const isSelected = selectedCollection
      ? channelCollections.includes(selectedCollection)
      : true

    video.setAttribute('is-collection-selected', String(isSelected))
  })
}

const observedWrappers = new WeakSet<Element>()

export function subscriptionsVideos(
  selectedCollection: string | null,
  signal: AbortSignal,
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

  loadChannelToCollectionsMap()
  markVideos(videosWrapper)

  if (observedWrappers.has(videosWrapper)) {
    return true
  }

  observedWrappers.add(videosWrapper)

  const videosObserver = new MutationObserver(() => {
    markVideos(videosWrapper)
  })

  videosObserver.observe(videosWrapper, {
    childList: true,
    subtree: true,
  })
  signal.addEventListener('abort', () => videosObserver.disconnect(), {
    once: true,
  })
  return true
}
