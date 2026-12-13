import { PROBE, q, qAll } from '../../youtube/selectors'
import { collectionsState } from '../collections/state'
import {
  collectionsOfChannel,
  collectionsOfCollaborator,
  loadChannelToCollectionsMap,
} from './channel-map'

interface VideoChannels {
  bylineNames: string[]
  hasChannelsMissingFromByline: boolean
}

function textsOf(elements: Iterable<Element>): string[] {
  return Array.from(elements, (element) => element.textContent?.trim() ?? '')
    .filter(Boolean)
}

function channelsOf(video: Element): VideoChannels | null {
  const singleChannel = q('subscriptions.channelLink', video, PROBE)
  if (singleChannel) {
    return {
      bylineNames: textsOf([singleChannel]),
      hasChannelsMissingFromByline: false,
    }
  }

  const avatarStack = q('subscriptions.collaborationAvatarStack', video, PROBE)
  const bylineRow = q('subscriptions.bylineRow', video, PROBE)
  if (!avatarStack || !bylineRow) return null

  const bylineNames = textsOf(
    qAll('subscriptions.bylineNames', bylineRow, PROBE),
  )
  const channelCount = qAll(
    'subscriptions.collaborationAvatar',
    avatarStack,
    PROBE,
  ).length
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
  const videos = qAll('subscriptions.videoCard', videosWrapper, PROBE)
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
  const videosWrapper = q('subscriptions.feedContents', document, PROBE)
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
