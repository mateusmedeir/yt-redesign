export interface Scope {
  signal: AbortSignal
  cleanups: (() => void)[]
  dispose(): void
}

export function createScope(parent: AbortSignal): Scope {
  const controller = new AbortController()
  const { signal } = controller
  const cleanups: Scope['cleanups'] = []
  parent.addEventListener('abort', () => controller.abort(), { signal })
  signal.addEventListener(
    'abort',
    () => cleanups.splice(0).reverse().forEach((revert) => revert()),
    { once: true },
  )
  return { signal, cleanups, dispose: () => controller.abort() }
}

export function setScopedAttribute(
  scope: Scope,
  element: Element,
  name: string,
  value = '',
): void {
  element.setAttribute(name, value)
  scope.cleanups.push(() => element.removeAttribute(name))
}

export function detachScoped(scope: Scope, node: Element): DocumentFragment {
  const parent = node.parentNode!
  const next = node.nextSibling
  scope.cleanups.push(() => {
    parent.insertBefore(node, next?.parentNode === parent ? next : null)
  })
  const fragment = document.createDocumentFragment()
  fragment.appendChild(node)
  return fragment
}
