import { logger } from '../../utils/logger'

// TODO(phase-3): move off YouTube's localStorage with the collections and subscriptions features.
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
