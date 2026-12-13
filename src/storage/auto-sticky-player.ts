import { storage } from 'wxt/utils/storage'

import { logger } from '../utils/logger'

const KEY = 'local:autoStickyPlayer'

function defineAutoStickyItem() {
  return storage.defineItem<boolean>(KEY, { version: 1, fallback: false })
}

let item: ReturnType<typeof defineAutoStickyItem> | undefined

// `defineItem` makes its own uncatchable read: define it only after ours succeeded.
async function autoStickyItem() {
  if (!item) await storage.getItem(KEY)
  return (item ??= defineAutoStickyItem())
}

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
