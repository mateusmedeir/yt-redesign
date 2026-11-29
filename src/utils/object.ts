export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function entriesWhere<T>(
  record: Record<string, unknown>,
  isValid: (value: unknown) => value is T,
): Record<string, T> {
  return Object.fromEntries(
    Object.entries(record).filter((entry): entry is [string, T] =>
      isValid(entry[1]),
    ),
  )
}
