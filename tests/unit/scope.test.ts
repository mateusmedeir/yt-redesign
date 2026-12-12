import { describe, expect, it } from 'vitest'

import { removeHooks } from '../../src/utils/hooks'
import {
  createScope,
  detachScoped,
  setScopedAttribute,
} from '../../src/utils/scope'

function appendDiv(parent: Element): HTMLElement {
  const child = document.createElement('div')
  parent.append(child)
  return child
}

describe('createScope', () => {
  it('aborts with its parent and reverts the undo list in reverse order', () => {
    const parent = new AbortController()
    const scope = createScope(parent.signal)
    const order: number[] = []
    scope.cleanups.push(() => order.push(1), () => order.push(2))

    parent.abort()

    expect(scope.signal.aborted).toBe(true)
    expect(order).toEqual([2, 1])
  })

  it('disposes without aborting its parent', () => {
    const parent = new AbortController()
    const scope = createScope(parent.signal)

    scope.dispose()

    expect(scope.signal.aborted).toBe(true)
    expect(parent.signal.aborted).toBe(false)
  })
})

describe('setScopedAttribute', () => {
  it('sets the attribute and removes it when the scope ends', () => {
    const element = appendDiv(document.body)
    const scope = createScope(new AbortController().signal)

    setScopedAttribute(scope, element, 'data-ytr-x', 'a')
    expect(element.getAttribute('data-ytr-x')).toBe('a')

    scope.dispose()
    expect(element.hasAttribute('data-ytr-x')).toBe(false)
  })
})

describe('detachScoped', () => {
  it('moves the node out and puts it back before its next sibling when the scope ends', () => {
    const host = appendDiv(document.body)
    const first = appendDiv(host)
    const second = appendDiv(host)
    const third = appendDiv(host)
    const scope = createScope(new AbortController().signal)

    const fragment = detachScoped(scope, second)
    expect(fragment.firstChild).toBe(second)
    expect([...host.children]).toEqual([first, third])

    scope.dispose()
    expect([...host.children]).toEqual([first, second, third])
  })

  it('appends the node back when its next sibling is gone', () => {
    const host = appendDiv(document.body)
    const first = appendDiv(host)
    const second = appendDiv(host)
    const scope = createScope(new AbortController().signal)

    detachScoped(scope, first)
    second.remove()
    scope.dispose()

    expect([...host.children]).toEqual([first])
  })
})

describe('removeHooks', () => {
  it('removes every listed hook below the root and leaves other attributes', () => {
    const root = appendDiv(document.body)
    const a = appendDiv(root)
    const b = appendDiv(root)
    a.setAttribute('data-ytr-a', '')
    a.setAttribute('data-keep', '')
    b.setAttribute('data-ytr-b', '')

    removeHooks(root, { a: 'data-ytr-a', b: 'data-ytr-b' })

    expect(a.getAttributeNames()).toEqual(['data-keep'])
    expect(b.getAttributeNames()).toEqual([])
  })
})
