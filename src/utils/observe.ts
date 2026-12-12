export function hasAddedNodes(records: readonly MutationRecord[]): boolean {
  return records.some((record) => record.addedNodes.length > 0)
}

export function observeAncestors(
  observer: MutationObserver,
  node: Element,
  stopAt: Element,
): void {
  let ancestor = node.parentElement
  while (ancestor) {
    observer.observe(ancestor, { childList: true })
    if (ancestor === stopAt) return
    ancestor = ancestor.parentElement
  }
}

export function observeUntil(
  attach: (observer: MutationObserver) => void,
  check: (records: MutationRecord[]) => boolean,
  signal: AbortSignal,
): () => void {
  const observer = new MutationObserver((records) => {
    if (check(records)) stop()
  })
  const stop = () => {
    observer.disconnect()
    signal.removeEventListener('abort', stop)
  }
  if (signal.aborted) return stop

  attach(observer)
  signal.addEventListener('abort', stop)
  return stop
}
