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

// Versions before the textContent switch stored names as escaped, untrimmed innerHTML.
export const LEGACY_NAMES_MIGRATED = 'ytr-collections-names-migrated'

function decodeLegacyName(name: string): string {
  // DOMParser documents are inert: nothing in the string runs or loads.
  return (
    new DOMParser().parseFromString(name, 'text/html').body.textContent ?? ''
  ).trim()
}

export function readStoredCollections(): Collections | null {
  // A missing item reaches JSON.parse as null, which parses to null.
  // TODO(phase-2): invalid JSON throws.
  const collections = JSON.parse(
    localStorage.getItem('yt-collections') as string,
  ) as Collections | null

  // Once only, so a name that really contains "&amp;" is not decoded again.
  if (localStorage.getItem(LEGACY_NAMES_MIGRATED) !== '1') {
    if (collections) {
      for (const [collection, channels] of Object.entries(collections)) {
        collections[collection] = Object.fromEntries(
          Object.entries(channels ?? {}).map(([name, data]) => [
            decodeLegacyName(name),
            data,
          ]),
        )
      }
      localStorage.setItem('yt-collections', JSON.stringify(collections))
    }
    localStorage.setItem(LEGACY_NAMES_MIGRATED, '1')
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
