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

export function removeHooks(
  root: ParentNode,
  hooks: Readonly<Record<string, HookAttribute>>,
): void {
  Object.values(hooks).forEach((hook) => {
    queryHookAll(hook, root).forEach((element) =>
      element.removeAttribute(hook),
    )
  })
}
