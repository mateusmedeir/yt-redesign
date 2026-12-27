type LegacyOwnClass =
  | `yt-collections__${string}`
  | 'yt-watch-comment'
  | `yt-watch-comment__${string}`
  | 'yt-results-filters'
  | 'secondary__tabs'

export type OwnClass = `ytr-${string}` | LegacyOwnClass

function ownSelector(className: OwnClass): string {
  return `.${CSS.escape(className)}`
}

export function queryOwn<E extends Element = Element>(
  className: OwnClass,
  root: ParentNode = document,
): E | null {
  return root.querySelector<E>(ownSelector(className))
}

export function queryOwnAll<E extends Element = Element>(
  className: OwnClass,
  root: ParentNode = document,
): E[] {
  return Array.from(root.querySelectorAll<E>(ownSelector(className)))
}

export function findClosestOwn<E extends Element = Element>(
  element: Element,
  className: OwnClass,
): E | null {
  return element.closest<E>(ownSelector(className))
}

export function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches('input, textarea, select'))
  )
}

export function isShortcutIgnored(event: KeyboardEvent): boolean {
  return (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey ||
    event.isComposing ||
    isEditableTarget(event.target)
  )
}
