import { PROBE, q } from '../../youtube/selectors'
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
    const subscribedChannel = collectionsState.subscribedChannels[channel.value]
    if (!subscribedChannel) return

    const channelElement = findSubscribedChannelElement(channel.value)
    if (!channelElement) return

    const imgSrc = q<HTMLImageElement>(
      'collections.channelAvatar',
      channelElement,
      PROBE,
    )?.src
    collectionChannels[channel.value] = imgSrc
      ? { ...subscribedChannel, img: imgSrc }
      : subscribedChannel
  })

  return collectionChannels
}

export function getStoredChannelsNotOffered(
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
    ...getStoredChannelsNotOffered(stored, offered),
    ...selectedButGone,
  ])
  const kept = Object.entries(stored).filter(([name]) => keptNames.has(name))

  return { ...fromPage, ...Object.fromEntries(kept) }
}
