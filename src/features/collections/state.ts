export interface ChannelData {
  subscribers: string
  img: string
  url: string
}

/** Collection name → channel name → channel data. */
export type Collections = Record<string, Record<string, ChannelData>>

export const collectionsState: {
  collections: Collections | null
  subscribedChannels: Record<string, ChannelData>
  subscribedChannelsElements: Element[]
} = {
  collections: null,
  subscribedChannels: {},
  subscribedChannelsElements: [],
}

export function readStoredCollections(): Collections | null {
  // A missing item reaches JSON.parse as null, which parses to null.
  // TODO(phase-2): invalid JSON throws.
  return JSON.parse(
    localStorage.getItem('yt-collections') as string,
  ) as Collections | null
}

export function findSubscribedChannelElement(
  channelName: string,
): Element | undefined {
  return collectionsState.subscribedChannelsElements.find((element) => {
    // TODO(phase-2): throws when the card has no name element.
    const name = element.querySelector('#info #text-container #text')!.innerHTML
    return name === channelName
  })
}
