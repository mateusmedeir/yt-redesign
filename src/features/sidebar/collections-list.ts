import { pageState, triggerObserver } from '../../utils/page-state'
import { readStoredCollections } from '../collections/state'
import { createEndpoint } from './endpoint'

export function insertAsideCollectionsContent(
  collectionsContent: Element,
): void {
  const collectionsList = readStoredCollections()

  if (collectionsList) {
    Object.keys(collectionsList).forEach((key) => {
      const collectionButton = createEndpoint(
        '/feed/subscriptions',
        key,
        null,
        null,
        () => {
          localStorage.setItem('yt-collection-selected', key)
          pageState.url = null
          triggerObserver()
        },
        true,
      )

      collectionsContent.appendChild(collectionButton)
    })
  }
}
