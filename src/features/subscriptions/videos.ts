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

const COLLABORATION_AVATAR_STACK = 'yt-avatar-stack-view-model'
const COLLABORATION_AVATARS = 'avatar-view-model'
const BYLINE_ROW = 'yt-content-metadata-view-model [role="group"]'
const BYLINE_NAMES = 'span[role="text"]:not([aria-label])'

function findChannelNameElement(video: Element): Element | null {
  for (const selector of CHANNEL_NAME_SELECTORS) {
    const match = video.querySelector(selector)
    if (match) return match
  }
  return null
}

interface VideoChannels {
  bylineNames: string[]
  hasChannelsMissingFromByline: boolean
}

function textsOf(elements: Iterable<Element>): string[] {
  return Array.from(elements, (element) => element.textContent?.trim() ?? '')
    .filter(Boolean)
}

function channelsOf(video: Element): VideoChannels | null {
  const singleChannel = findChannelNameElement(video)
  if (singleChannel) {
    return {
      bylineNames: textsOf([singleChannel]),
      hasChannelsMissingFromByline: false,
    }
  }

  const avatarStack = video.querySelector(COLLABORATION_AVATAR_STACK)
  const bylineRow = video.querySelector(BYLINE_ROW)
  if (!avatarStack || !bylineRow) return null

  const bylineNames = textsOf(bylineRow.querySelectorAll(BYLINE_NAMES))
  const channelCount = avatarStack.querySelectorAll(COLLABORATION_AVATARS).length
  return {
    bylineNames,
    hasChannelsMissingFromByline: channelCount > bylineNames.length,
  }
}

interface VideoCollections {
  collections: string[]
  hasChannelsMissingFromByline: boolean
}

function collectionsOfVideo(video: Element): VideoCollections | null {
  const channels = channelsOf(video)
  const [mainChannel, ...collaborators] = channels?.bylineNames ?? []
  if (!channels || !mainChannel) return null

  const collections = [
    ...collectionsOfChannel(mainChannel),
    ...collaborators.flatMap(collectionsOfCollaborator),
  ]
  return {
    collections: [...new Set(collections)],
    hasChannelsMissingFromByline: channels.hasChannelsMissingFromByline,
  }
}

function markVideos(videosWrapper: Element): void {
  if (!collectionsState.collections) return

  const selectedCollection = videosWrapper.getAttribute('collection-selected')
  const videos = videosWrapper.querySelectorAll('ytd-rich-item-renderer')
  if (videos.length === 0) return

  videos.forEach((video) => {
    const videoCollections = collectionsOfVideo(video)
    if (!videoCollections) return

    const { collections, hasChannelsMissingFromByline } = videoCollections
    video.setAttribute('collections', collections.join(','))

    const isSelected = selectedCollection
      ? collections.includes(selectedCollection)
      : true

    const cannotRuleOutSelection = !isSelected && hasChannelsMissingFromByline
    if (cannotRuleOutSelection) {
      video.removeAttribute('is-collection-selected')
      return
    }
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

  if (signal.aborted || observedWrappers.has(videosWrapper)) {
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
  signal.addEventListener(
    'abort',
    () => {
      videosObserver.disconnect()
      observedWrappers.delete(videosWrapper)
    },
    { once: true },
  )
  return true
}
