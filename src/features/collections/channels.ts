import {
  type ChannelData,
  collectionsState,
  findSubscribedChannelElement,
} from './state'

/** Data of the selected channels, with the avatar currently on the page. */
export function buildCollectionChannels(
  channels: { value: string }[],
): Record<string, ChannelData> {
  const collectionChannels: Record<string, ChannelData> = {}

  channels.forEach((channel) => {
    const collectionChannel = collectionsState.subscribedChannels[channel.value]
    if (!collectionChannel) return

    const channelElement = findSubscribedChannelElement(channel.value)
    if (!channelElement) return

    const imgSrc =
      channelElement.querySelector<HTMLImageElement>('#avatar img')?.src
    if (imgSrc) {
      collectionChannel.img = imgSrc
    }

    collectionChannels[channel.value] = collectionChannel
  })

  return collectionChannels
}

export function channelsNotOffered(
  stored: Record<string, ChannelData>,
  offered: string[],
): string[] {
  return Object.keys(stored).filter((name) => !offered.includes(name))
}

export function updateCollectionChannels(
  stored: Record<string, ChannelData>,
  offered: string[],
  selected: { value: string }[],
): Record<string, ChannelData> {
  const fromPage = buildCollectionChannels(selected)
  const selectedButGone = selected
    .map((channel) => channel.value)
    .filter((name) => !Object.hasOwn(fromPage, name))
  const keptNames = new Set([
    ...channelsNotOffered(stored, offered),
    ...selectedButGone,
  ])
  const kept = Object.entries(stored).filter(([name]) => keptNames.has(name))

  return { ...fromPage, ...Object.fromEntries(kept) }
}
