import { matches, PROBE, q, type SelectorKey } from './selectors'

export interface Placement {
  readonly find: SelectorKey
  readonly climbTo?: SelectorKey
  readonly position: 'before' | 'after' | 'append'
}

function climbTo(
  start: Element,
  key: SelectorKey,
  root: ParentNode,
): Element | null {
  let node: Element | null = start
  while (node && node !== root) {
    if (matches(key, node)) return node
    node = node.parentElement
  }
  return null
}

export function placeElement(
  element: Element,
  placement: Placement,
  root: ParentNode = document,
): boolean {
  const found = q(placement.find, root, PROBE)
  const anchor =
    found && placement.climbTo ? climbTo(found, placement.climbTo, root) : found
  if (!anchor) return false

  if (placement.position === 'before') anchor.before(element)
  else if (placement.position === 'after') anchor.after(element)
  else anchor.append(element)
  return true
}
