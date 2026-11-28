import { logger } from '../../utils/logger'

/**
 * Tells the collections and subscriptions features what was clicked in the
 * sidebar.
 * TODO(phase-3): those features still read these keys from YouTube's
 * localStorage; move the handoff off it together with them. Add no new keys.
 */
export function writeHandoff(
  key: 'ytr-selected-collections-tab' | 'yt-collection-selected',
  value: string,
): void {
  try {
    localStorage.setItem(key, value)
  } catch (error) {
    logger.warn('sidebar: handoff not saved', error)
  }
}
