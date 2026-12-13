import {
  storage,
  type StorageItemKey,
  type WxtStorageItem,
  type WxtStorageItemOptions,
} from 'wxt/utils/storage'

export function createLazyItem<T>(
  key: StorageItemKey,
  options: WxtStorageItemOptions<T> & { fallback: T },
): () => Promise<WxtStorageItem<T, Record<string, unknown>>> {
  let item: WxtStorageItem<T, Record<string, unknown>> | undefined

  // `defineItem` makes its own uncatchable read: define it only after ours succeeded.
  return async () => {
    if (!item) await storage.getItem(key)
    return (item ??= storage.defineItem<T>(key, options))
  }
}
