export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function filterEntries<T>(
  record: Record<string, unknown>,
  isValid: (value: unknown) => value is T,
): Record<string, T> {
  return Object.fromEntries(
    Object.entries(record).filter((entry): entry is [string, T] =>
      isValid(entry[1]),
    ),
  )
}

export function replaceEntry<T>(
  record: Record<string, T>,
  oldKey: string,
  newKey: string,
  value: T,
): Record<string, T> {
  return Object.fromEntries(
    Object.entries(record).map(([key, current]) =>
      key === oldKey ? [newKey, value] : [key, current],
    ),
  )
}
