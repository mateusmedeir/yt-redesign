import { logger } from '../../utils/logger'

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

function isCollectionsRecord(value: unknown): value is Collections {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readStoredCollections(): Collections | null {
  const raw = localStorage.getItem('yt-collections')
  if (raw === null) {
    decodeNamesSavedAsInnerHtmlOnce(null)
    return null
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    logger.warn('collections: invalid stored JSON', error)
    return null
  }

  if (parsed === null) {
    decodeNamesSavedAsInnerHtmlOnce(null)
    return null
  }

  if (!isCollectionsRecord(parsed)) {
    logger.warn('collections: stored value is not an object')
    return null
  }

  decodeNamesSavedAsInnerHtmlOnce(parsed)
  return parsed
}

export function findSubscribedChannelElement(
  channelName: string,
): Element | undefined {
  return collectionsState.subscribedChannelsElements.find((element) => {
    const name = element
      .querySelector('#info #text-container #text')
      ?.textContent?.trim()
    return name === channelName
  })
}
