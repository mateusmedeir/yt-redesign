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

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&nbsp;': '\u00a0',
}

/**
 * Earlier versions saved channel names as `innerHTML`, untrimmed and with these
 * characters escaped. The page is now read as trimmed `textContent`. One pass,
 * so `&amp;lt;` stays the text `&lt;`.
 */
function normalizeChannelName(name: string): string {
  return name
    .replace(/&(amp|lt|gt|nbsp);/g, (entity) => HTML_ENTITIES[entity]!)
    .trim()
}

export function readStoredCollections(): Collections | null {
  // A missing item reaches JSON.parse as null, which parses to null.
  // TODO(phase-2): invalid JSON throws.
  const collections = JSON.parse(
    localStorage.getItem('yt-collections') as string,
  ) as Collections | null

  for (const [collection, channels] of Object.entries(collections ?? {})) {
    collections![collection] = Object.fromEntries(
      Object.entries(channels ?? {}).map(([name, data]) => [
        normalizeChannelName(name),
        data,
      ]),
    )
  }

  return collections
}

export function findSubscribedChannelElement(
  channelName: string,
): Element | undefined {
  return collectionsState.subscribedChannelsElements.find((element) => {
    // TODO(phase-2): throws when the card has no name element.
    const name = element
      .querySelector('#info #text-container #text')!
      .textContent.trim()
    return name === channelName
  })
}
