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

const INNER_HTML_NAMES_DECODED = 'ytr-collections-names-migrated'

function textOfInnerHtml(html: string): string {
  return (
    new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
  ).trim()
}

function decodeNamesSavedAsInnerHtmlOnce(collections: Collections | null): void {
  if (localStorage.getItem(INNER_HTML_NAMES_DECODED) === '1') return

  if (collections) {
    for (const [collection, channels] of Object.entries(collections)) {
      collections[collection] = Object.fromEntries(
        Object.entries(channels ?? {}).map(([name, data]) => [
          textOfInnerHtml(name),
          data,
        ]),
      )
    }
    localStorage.setItem('yt-collections', JSON.stringify(collections))
  }
  localStorage.setItem(INNER_HTML_NAMES_DECODED, '1')
}

export function readStoredCollections(): Collections | null {
  // A missing item reaches JSON.parse as null, which parses to null.
  // TODO(phase-2): invalid JSON throws.
  const collections = JSON.parse(
    localStorage.getItem('yt-collections') as string,
  ) as Collections | null

  decodeNamesSavedAsInnerHtmlOnce(collections)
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
