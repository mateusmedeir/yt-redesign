import { describe, expect, it } from 'vitest'

import {
  createHtmlElement,
  createIconImage,
  removeStyleProperty,
  setTextContent,
} from '../../src/utils/dom'
import { removeHooks, setHook } from '../../src/utils/hooks'
import {
  createScope,
  detachScoped,
  setScopedAttribute,
} from '../../src/utils/scope'
import { appendDiv } from '../page'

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

  it('works without a parent and reverts its undo list on dispose', () => {
    const scope = createScope()
    const reverted: string[] = []
    scope.cleanups.push(() => reverted.push('done'))

    scope.dispose()

    expect(scope.signal.aborted).toBe(true)
    expect(reverted).toEqual(['done'])
  })

  it('aborts right away when its parent is already aborted', () => {
    const parent = new AbortController()
    parent.abort()

    const scope = createScope(parent.signal)

    expect(scope.signal.aborted).toBe(true)
  })

  it('does not run cleanups pushed after it was aborted by its parent', () => {
    const parent = new AbortController()
    parent.abort()
    const scope = createScope(parent.signal)
    const reverted: string[] = []

    scope.cleanups.push(() => reverted.push('late'))
    scope.dispose()

    expect(reverted).toEqual([])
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

describe('createHtmlElement', () => {
  it('creates the tag with the class and the children in order', () => {
    const child = document.createElement('i')

    const element = createHtmlElement('p', 'one two', 'text', child)

    expect(element.tagName).toBe('P')
    expect(element.className).toBe('one two')
    expect([...element.childNodes]).toEqual([
      document.createTextNode('text'),
      child,
    ])
  })

  it('leaves the element bare without a class or children', () => {
    const element = createHtmlElement('span')

    expect(element.hasAttribute('class')).toBe(false)
    expect(element.childNodes.length).toBe(0)
  })
})

describe('createIconImage', () => {
  it('creates a decorative image with the source and the class', () => {
    const image = createIconImage('data:image/gif;base64,AAAA', 'icon')

    expect(image.getAttribute('src')).toBe('data:image/gif;base64,AAAA')
    expect(image.getAttribute('alt')).toBe('')
    expect(image.className).toBe('icon')
  })

  it('omits the class when none is given', () => {
    expect(createIconImage('data:image/gif;base64,AAAA').hasAttribute('class')).toBe(
      false,
    )
  })
})

describe('setTextContent', () => {
  it('writes only when the text differs', () => {
    const element = appendDiv(document.body)
    element.textContent = 'old'
    const observer = new MutationObserver(() => undefined)
    observer.observe(element, { childList: true, characterData: true, subtree: true })

    setTextContent(element, 'old')
    expect(observer.takeRecords()).toHaveLength(0)

    setTextContent(element, 'new')
    expect(element.textContent).toBe('new')
    expect(observer.takeRecords().length).toBeGreaterThan(0)
  })
})

describe('removeStyleProperty', () => {
  it('removes the property and the style attribute once it is empty', () => {
    const element = appendDiv(document.body)
    element.style.setProperty('--ytr-x', '1px')

    removeStyleProperty(element, '--ytr-x')

    expect(element.hasAttribute('style')).toBe(false)
  })

  it('keeps the style attribute while other properties remain', () => {
    const element = appendDiv(document.body)
    element.style.setProperty('--ytr-x', '1px')
    element.style.order = '2'

    removeStyleProperty(element, '--ytr-x')

    expect(element.style.order).toBe('2')
    expect(element.style.getPropertyValue('--ytr-x')).toBe('')
  })
})

describe('setHook', () => {
  it('sets the hook with an empty value by default', () => {
    const element = appendDiv(document.body)

    setHook(element, 'data-ytr-a')

    expect(element.getAttribute('data-ytr-a')).toBe('')
  })

  it('sets a custom value and replaces a different one', () => {
    const element = appendDiv(document.body)

    setHook(element, 'data-ytr-a', 'one')
    setHook(element, 'data-ytr-a', 'two')

    expect(element.getAttribute('data-ytr-a')).toBe('two')
  })

  it('does not write again when the value is unchanged', () => {
    const element = appendDiv(document.body)
    setHook(element, 'data-ytr-a', 'one')
    const observer = new MutationObserver(() => undefined)
    observer.observe(element, { attributes: true })

    setHook(element, 'data-ytr-a', 'one')

    expect(observer.takeRecords()).toHaveLength(0)
  })

  it('ignores a missing element', () => {
    expect(() => setHook(null, 'data-ytr-a')).not.toThrow()
  })
})
