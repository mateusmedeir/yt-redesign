import { logger } from '../../utils/logger'
import { pageState, triggerObserver } from '../../utils/page-state'
import { type Collections, readStoredCollections } from '../collections/state'
import { createEndpoint } from './endpoint'
import { writeHandoff } from './handoff'

function readCollections(): Collections | null {
  try {
    return readStoredCollections()
  } catch (error) {
    logger.warn('sidebar: stored collections are unreadable', error)
    return null
  }
}

export function insertAsideCollectionsContent(
  collectionsContent: Element,
  signal?: AbortSignal,
): void {
  const collectionsList = readCollections()

  if (collectionsList) {
    Object.keys(collectionsList).forEach((key) => {
      const collectionButton = createEndpoint(
        '/feed/subscriptions',
        key,
        null,
        null,
        () => {
          writeHandoff('yt-collection-selected', key)
          pageState.url = null
          triggerObserver()
        },
        true,
        signal,
      )

      collectionsContent.appendChild(collectionButton)
    })
  }
}
