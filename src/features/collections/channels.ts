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

    // TODO(phase-2): throws when the card has no avatar.
    const imgSrc =
      channelElement.querySelector<HTMLImageElement>('#avatar img')!.src
    collectionChannel.img = imgSrc

    collectionChannels[channel.value] = collectionChannel
  })

  return collectionChannels
}
