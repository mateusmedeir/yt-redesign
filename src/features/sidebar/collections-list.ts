import { pageState } from '../../utils/page-state'
import { notifyRouteRefresh } from '../../youtube/navigation'
import { readStoredCollections } from '../collections/state'
import { createEndpoint } from './endpoint'

interface CollectionsListOptions {
  role?: 'menuitem'
  onSelect?: () => void
}

export function insertAsideCollectionsContent(
  collectionsContent: Element,
  signal?: AbortSignal,
  options: CollectionsListOptions = {},
): number {
  const names = Object.keys(readStoredCollections() ?? {})

  names.forEach((key) => {
    const collectionButton = createEndpoint(
      '/feed/subscriptions',
      key,
      null,
      null,
      () => {
        options.onSelect?.()
        pageState.selectedCollection = key
        notifyRouteRefresh()
      },
      true,
      signal,
    )
    if (options.role) collectionButton.setAttribute('role', options.role)

    collectionsContent.appendChild(collectionButton)
  })
  return names.length
}
