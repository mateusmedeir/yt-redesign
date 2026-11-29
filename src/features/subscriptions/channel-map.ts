import { collectionsState } from '../collections/state'

let channelToCollectionsMap: Record<string, string[]> = {}

export function collectionsOfChannel(channelName: string): string[] {
  return channelToCollectionsMap[channelName] || []
}

export function collectionsOfCollaborator(bylineText: string): string[] {
  return Object.keys(channelToCollectionsMap)
    .filter(
      (channelName) =>
        bylineText === channelName || bylineText.endsWith(` ${channelName}`),
    )
    .flatMap(collectionsOfChannel)
}

export function loadChannelToCollectionsMap(): void {
  channelToCollectionsMap = {}

  const { collections } = collectionsState
  if (!collections) return

  for (const [collectionName, channels] of Object.entries(collections)) {
    for (const channelName in channels) {
      ;(channelToCollectionsMap[channelName] ||= []).push(collectionName)
    }
  }
}
