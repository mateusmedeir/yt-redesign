export function collectHookNames(
  prefix: string,
  root: ParentNode = document,
): string[] {
  return Array.from(root.querySelectorAll('*')).flatMap((element) =>
    element.getAttributeNames().filter((name) => name.startsWith(prefix)),
  )
}

export function cloneWithoutHooks<E extends Element>(element: E): E {
  const clone = element.cloneNode(true) as E
  for (const node of [clone, ...clone.querySelectorAll('*')]) {
    node
      .getAttributeNames()
      .filter((name) => name.startsWith('data-ytr-'))
      .forEach((name) => node.removeAttribute(name))
  }
  return clone
}
