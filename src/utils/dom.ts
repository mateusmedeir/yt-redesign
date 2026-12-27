export function createHtmlElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  if (className) element.className = className
  if (children.length > 0) element.append(...children)
  return element
}

export function createIconImage(
  src: string,
  className?: string,
): HTMLImageElement {
  const image = createHtmlElement('img', className)
  image.src = src
  image.alt = ''
  return image
}

export function setTextContent(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text
}

export function removeStyleProperty(
  element: HTMLElement,
  property: string,
): void {
  element.style.removeProperty(property)
  if (element.getAttribute('style') === '') element.removeAttribute('style')
}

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
