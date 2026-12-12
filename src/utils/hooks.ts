export function removeHooks(
  root: ParentNode,
  hooks: Readonly<Record<string, string>>,
): void {
  Object.values(hooks).forEach((hook) => {
    root
      .querySelectorAll(`[${hook}]`)
      .forEach((element) => element.removeAttribute(hook))
  })
}
