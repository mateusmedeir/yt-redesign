const COLLECTIONS_DATA_KEYS = [
  'yt-collections',
  'yt-collections-corrupt',
  'ytr-collections-names-migrated',
]

export function youtubeLocalStorageKeysBesidesCollectionsData(): string[] {
  return Object.keys(localStorage).filter(
    (key) => !COLLECTIONS_DATA_KEYS.includes(key),
  )
}
