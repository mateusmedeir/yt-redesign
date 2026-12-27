import { storage } from 'wxt/utils/storage'

import { logger } from '../utils/logger'
import { createLazyItem } from './item'

const KEY = 'local:autoStickyPlayer'

const autoStickyItem = createLazyItem<boolean>(KEY, {
  version: 1,
  fallback: false,
})

export async function readAutoStickyPlayer(): Promise<boolean> {
  try {
    return (await (await autoStickyItem()).getValue()) === true
  } catch (error) {
    logger.warn('sticky-player: stored preference is unreadable', error)
    return false
  }
}

export async function writeAutoStickyPlayer(enabled: boolean): Promise<void> {
  try {
    await (await autoStickyItem()).setValue(enabled)
  } catch (error) {
    logger.warn('sticky-player: preference not saved', error)
  }
}

export function watchAutoStickyPlayer(
  onChange: (enabled: boolean) => void,
  signal: AbortSignal,
): void {
  const unwatch = storage.watch<boolean>(KEY, (enabled) =>
    onChange(enabled === true),
  )
  if (signal.aborted) unwatch()
  else signal.addEventListener('abort', unwatch, { once: true })
}
