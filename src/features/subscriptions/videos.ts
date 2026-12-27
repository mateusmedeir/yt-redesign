import { observeMutations } from '../../utils/observe'
import { matches, PROBE, q, qAll } from '../../youtube/selectors'
import { collectionsState } from '../collections/state'
import {
  getCollectionsOfChannel,
  getCollectionsOfCollaborator,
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
    ...getCollectionsOfChannel(mainChannel),
    ...collaborators.flatMap(getCollectionsOfCollaborator),
  ]
  return {
    collections: [...new Set(collections)],
    hasChannelsMissingFromByline: channels.hasChannelsMissingFromByline,
  }
}

function markVideo(video: Element, selectedCollection: string | null): void {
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
}

function markVideos(
  videos: Iterable<Element>,
  videosWrapper: Element,
): void {
  if (!collectionsState.collections) return

  const selectedCollection = videosWrapper.getAttribute('collection-selected')
  for (const video of videos) markVideo(video, selectedCollection)
}

function findVideoOf(node: Node, videosWrapper: Element): Element | null {
  let ancestor = node instanceof Element ? node : node.parentElement
  while (ancestor && ancestor !== videosWrapper) {
    if (matches('subscriptions.videoCard', ancestor)) return ancestor
    ancestor = ancestor.parentElement
  }
  return null
}

function collectAffectedVideos(
  records: readonly MutationRecord[],
  videosWrapper: Element,
): Set<Element> {
  const affected = new Set<Element>()
  for (const { target, addedNodes } of records) {
    const video = findVideoOf(target, videosWrapper)
    if (video && !video.hasAttribute('collections')) affected.add(video)

    addedNodes.forEach((node) => {
      if (!(node instanceof Element) || !node.isConnected) return
      if (matches('subscriptions.videoCard', node)) affected.add(node)
      qAll('subscriptions.videoCard', node, PROBE).forEach((added) =>
        affected.add(added),
      )
    })
  }
  return affected
}

const observedWrappers = new WeakSet<Element>()

export function mountSubscriptionsVideos(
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
  markVideos(qAll('subscriptions.videoCard', videosWrapper, PROBE), videosWrapper)

  if (signal.aborted || observedWrappers.has(videosWrapper)) {
    return true
  }

  observedWrappers.add(videosWrapper)

  observeMutations(
    videosWrapper,
    { childList: true, subtree: true },
    (records) =>
      markVideos(collectAffectedVideos(records, videosWrapper), videosWrapper),
    signal,
  )
  signal.addEventListener(
    'abort',
    () => observedWrappers.delete(videosWrapper),
    { once: true },
  )
  return true
}
