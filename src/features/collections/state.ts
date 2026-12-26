import { logger } from '../../utils/logger'
import { filterEntries, isPlainObject } from '../../utils/object'
import { PROBE, q } from '../../youtube/selectors'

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
  }

  try {
    if (collections) {
      localStorage.setItem('yt-collections', JSON.stringify(collections))
    }
    localStorage.setItem(INNER_HTML_NAMES_DECODED, '1')
  } catch (error) {
    logger.debug('collections: decoded names not saved, retrying later', error)
  }
}

function isChannelData(value: unknown): value is ChannelData {
  return isPlainObject(value)
}

function validCollectionsOf(record: Record<string, unknown>): Collections {
  return Object.fromEntries(
    Object.entries(filterEntries(record, isPlainObject)).map(
      ([collection, channels]) => [
        collection,
        filterEntries(channels, isChannelData),
      ],
    ),
  )
}

const CORRUPT_COLLECTIONS_BACKUP = 'yt-collections-corrupt'

let rawWhoseBackupFailed: string | null = null

function backUpCorruptCollectionsOnce(raw: string, reason: string): void {
  if (localStorage.getItem(CORRUPT_COLLECTIONS_BACKUP) === raw) return

  try {
    localStorage.setItem(CORRUPT_COLLECTIONS_BACKUP, raw)
    logger.warn(
      `collections: ${reason}, backed up to ${CORRUPT_COLLECTIONS_BACKUP}`,
    )
  } catch (error) {
    if (rawWhoseBackupFailed === raw) return
    rawWhoseBackupFailed = raw
    logger.warn(`collections: ${reason}, backup failed`, error)
  }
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
  } catch {
    backUpCorruptCollectionsOnce(raw, 'invalid stored JSON')
    return null
  }

  if (parsed === null) {
    decodeNamesSavedAsInnerHtmlOnce(null)
    return null
  }

  if (!isPlainObject(parsed)) {
    backUpCorruptCollectionsOnce(raw, 'stored value has an unexpected shape')
    return null
  }

  const collections = validCollectionsOf(parsed)
  if (JSON.stringify(collections) !== JSON.stringify(parsed)) {
    backUpCorruptCollectionsOnce(raw, 'dropped invalid collection entries')
  }

  decodeNamesSavedAsInnerHtmlOnce(collections)
  return collections
}

export function hasCollection(name: string): boolean {
  return Object.hasOwn(collectionsState.collections ?? {}, name)
}

function isSameName(first: string, second: string): boolean {
  return (
    first.trim().localeCompare(second.trim(), 'en', {
      sensitivity: 'accent',
    }) === 0
  )
}

export function isNameTaken(name: string, ownName?: string): boolean {
  return Object.keys(collectionsState.collections ?? {}).some(
    (existing) => existing !== ownName && isSameName(existing, name),
  )
}

export function saveCollections(collections: Collections): void {
  collectionsState.collections = collections
  localStorage.setItem('yt-collections', JSON.stringify(collections))
}

export function findSubscribedChannelElement(
  channelName: string,
): Element | undefined {
  return collectionsState.subscribedChannelsElements.find((element) => {
    const name = q('collections.channelName', element, PROBE)?.textContent?.trim()
    return name === channelName
  })
}
