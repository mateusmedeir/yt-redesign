import { storage } from 'wxt/utils/storage'

import { logger } from '../utils/logger'

export interface CollectionsPageHandoff {
  collectionToEdit: string | null
}

interface StoredHandoff extends CollectionsPageHandoff {
  requestedAt: number
}

const KEY = 'local:collectionsPageHandoff'

const ABANDONED_NAVIGATION_AGE_MS = 30_000

function defineHandoffItem() {
  return storage.defineItem<StoredHandoff | null>(KEY, {
    version: 1,
    fallback: null,
  })
}

let item: ReturnType<typeof defineHandoffItem> | undefined

// `defineItem` makes its own uncatchable read: define it only after ours succeeded.
async function handoffItem() {
  if (!item) await storage.getItem(KEY)
  return (item ??= defineHandoffItem())
}

export async function writeCollectionsPageHandoff(
  collectionToEdit: string | null = null,
): Promise<void> {
  try {
    await (await handoffItem()).setValue({
      collectionToEdit,
      requestedAt: Date.now(),
    })
  } catch (error) {
    logger.warn('handoff: Collections page request not saved', error)
  }
}

export async function takeCollectionsPageHandoff(): Promise<CollectionsPageHandoff | null> {
  try {
    const handoff = await handoffItem()
    const stored = await handoff.getValue()
    if (!stored) return null
    await handoff.removeValue()
    const { requestedAt, collectionToEdit } = stored
    const abandoned = Date.now() - requestedAt >= ABANDONED_NAVIGATION_AGE_MS
    return abandoned ? null : { collectionToEdit }
  } catch (error) {
    logger.warn('handoff: Collections page request is unreadable', error)
    return null
  }
}
