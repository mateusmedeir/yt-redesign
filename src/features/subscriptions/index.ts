import { pageState } from '../../utils/page-state'
import { collectionsState, readStoredCollections } from '../collections/state'
import { defineFeature, type FeatureContext } from '../types'
import { mountSubscriptionsHeader } from './header'
import { mountSubscriptionsVideos } from './videos'

function mountSubscriptionsPage({ signal }: FeatureContext): boolean {
  if (!collectionsState.collections) {
    collectionsState.collections = readStoredCollections()
  }

  const { selectedCollection } = pageState
  pageState.lastSelectedCollection = selectedCollection

  return mountSubscriptionsHeader() && mountSubscriptionsVideos(selectedCollection, signal)
}

export default defineFeature({
  name: 'subscriptions',
  routes: ['subscriptions'],
  mount: mountSubscriptionsPage,
})
