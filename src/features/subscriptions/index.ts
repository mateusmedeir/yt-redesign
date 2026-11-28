import { pageState } from '../../utils/page-state'
import { collectionsState, readStoredCollections } from '../collections/state'
import { defineFeature, type FeatureContext } from '../types'
import { subscriptionsPageHeader } from './header'
import { subscriptionsVideos } from './videos'

function mountSubscriptionsPage({ signal }: FeatureContext): boolean {
  if (!collectionsState.collections) {
    collectionsState.collections = readStoredCollections()
  }

  const { selectedCollection } = pageState
  pageState.lastSelectedCollection = selectedCollection

  return subscriptionsPageHeader() && subscriptionsVideos(selectedCollection, signal)
}

export default defineFeature({
  name: 'subscriptions',
  routes: ['subscriptions'],
  mount: mountSubscriptionsPage,
})
