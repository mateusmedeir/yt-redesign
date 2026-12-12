export interface Scope {
  signal: AbortSignal
  undo: (() => void)[]
  dispose(): void
}

export function createScope(parent: AbortSignal): Scope {
  const controller = new AbortController()
  const { signal } = controller
  const undo: Scope['undo'] = []
  parent.addEventListener('abort', () => controller.abort(), { signal })
  signal.addEventListener(
    'abort',
    () => undo.splice(0).reverse().forEach((revert) => revert()),
    { once: true },
  )
  return { signal, undo, dispose: () => controller.abort() }
}

export function setAttribute(
  scope: Scope,
  element: Element,
  name: string,
  value = '',
): void {
  element.setAttribute(name, value)
  scope.undo.push(() => element.removeAttribute(name))
}

export function adopt(scope: Scope, node: Element): DocumentFragment {
  const parent = node.parentNode!
  const next = node.nextSibling
  scope.undo.push(() => {
    parent.insertBefore(node, next?.parentNode === parent ? next : null)
  })
  const fragment = document.createDocumentFragment()
  fragment.appendChild(node)
  return fragment
}
