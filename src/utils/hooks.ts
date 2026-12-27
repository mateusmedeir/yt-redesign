export type HookAttribute = `data-ytr-${string}`

export function queryHook<E extends Element = Element>(
  hook: HookAttribute,
  root: ParentNode = document,
): E | null {
  return root.querySelector<E>(`[${CSS.escape(hook)}]`)
}

export function queryHookAll<E extends Element = Element>(
  hook: HookAttribute,
  root: ParentNode = document,
): E[] {
  return Array.from(root.querySelectorAll<E>(`[${CSS.escape(hook)}]`))
}

export function setHook(
  element: Element | null,
  hook: HookAttribute,
  value = '',
): void {
  if (element && element.getAttribute(hook) !== value) {
    element.setAttribute(hook, value)
  }
}

export function removeHook(
  element: Element | null,
  hook: HookAttribute,
): void {
  element?.removeAttribute(hook)
}

export function removeHooksWithin(
  root: ParentNode,
  hooks: Readonly<Record<string, HookAttribute>>,
): void {
  Object.values(hooks).forEach((hook) => {
    queryHookAll(hook, root).forEach((element) => removeHook(element, hook))
  })
}
