export function uniqueDomId(name: string): string {
  return `ytr-${name}-${crypto.randomUUID()}`
}
