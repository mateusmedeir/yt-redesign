export function createDomId(name: string): string {
  return `ytr-${name}-${crypto.randomUUID()}`
}
