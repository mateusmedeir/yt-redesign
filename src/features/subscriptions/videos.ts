import { collectionsState } from '../collections/state'
import {
  collectionsOfChannel,
  collectionsOfCollaborator,
  loadChannelToCollectionsMap,
} from './channel-map'

// TODO(phase-3): move to src/youtube/selectors.ts.
const CHANNEL_NAME_SELECTORS = [
  'ytd-channel-name yt-formatted-string a.yt-simple-endpoint',
  '.ytLockupViewModelHost .ytContentMetadataViewModelMetadataRow a.ytAttributedStringLink',
  '.yt-lockup-view-model__metadata .yt-lockup-metadata-view-model__metadata .yt-content-metadata-view-model__metadata-row a',
] as const

const COLLABORATION_BYLINE_NAMES =
  '.ytLockupViewModelHost .ytContentMetadataViewModelMetadataRow span[role="text"]:not([aria-label])'

function findChannelNameElement(video: Element): Element | null {
  for (const selector of CHANNEL_NAME_SELECTORS) {
    const match = video.querySelector(selector)
    if (match) return match
  }
  return null
}

function bylineNamesOf(video: Element): string[] {
  const singleChannel = findChannelNameElement(video)
  const nameElements = singleChannel
    ? [singleChannel]
    : Array.from(video.querySelectorAll(COLLABORATION_BYLINE_NAMES))
  return nameElements
    .map((element) => element.textContent?.trim() ?? '')
    .filter(Boolean)
}

function collectionsOfVideo(video: Element): string[] | null {
  const [mainChannel, ...collaborators] = bylineNamesOf(video)
  if (!mainChannel) return null

  const collections = [
    ...collectionsOfChannel(mainChannel),
    ...collaborators.flatMap(collectionsOfCollaborator),
  ]
  return [...new Set(collections)]
}

function markVideos(videosWrapper: Element): void {
  if (!collectionsState.collections) return

  const selectedCollection = videosWrapper.getAttribute('collection-selected')
  const videos = videosWrapper.querySelectorAll('ytd-rich-item-renderer')
  if (videos.length === 0) return

  videos.forEach((video) => {
    const channelCollections = collectionsOfVideo(video)
    if (!channelCollections) return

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
