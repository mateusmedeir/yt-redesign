export type HookAttribute = `data-ytr-${string}`

function hookSelector(hook: HookAttribute): string {
  return `[${CSS.escape(hook)}]`
}

export function queryHook<E extends Element = Element>(
  hook: HookAttribute,
  root: ParentNode = document,
): E | null {
  return root.querySelector<E>(hookSelector(hook))
}

export function queryHookAll<E extends Element = Element>(
  hook: HookAttribute,
  root: ParentNode = document,
): E[] {
  return Array.from(root.querySelectorAll<E>(hookSelector(hook)))
}

export function findClosestHook<E extends Element = Element>(
  element: Element,
  hook: HookAttribute,
): E | null {
  return element.closest<E>(hookSelector(hook))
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
