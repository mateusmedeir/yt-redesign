import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  createHtmlElement,
  createIconImage,
  findClosestOwn,
  isEditableTarget,
  isShortcutIgnored,
  queryOwn,
  queryOwnAll,
  removeStyleProperty,
  setTextContent,
} from '../../src/utils/dom'
import { queryHook } from '../../src/utils/hooks'
import { appendDiv } from '../page'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('own class helpers', () => {
  it('finds the first and every element with the class', () => {
    document.body.innerHTML =
      '<div class="ytr-a" id="one"><p class="ytr-a" id="two"></p></div><p class="ytr-b"></p>'

    expect(queryOwn('ytr-a')?.id).toBe('one')
    expect(queryOwnAll('ytr-a').map((element) => element.id)).toEqual([
      'one',
      'two',
    ])
    expect(queryOwn('ytr-missing')).toBeNull()
    expect(queryOwnAll('ytr-missing')).toEqual([])
  })

  it('searches only inside the given root', () => {
    document.body.innerHTML =
      '<section id="root"><i class="ytr-a" id="inside"></i></section><i class="ytr-a"></i>'
    const root = document.getElementById('root')!

    expect(queryOwn('ytr-a', root)?.id).toBe('inside')
    expect(queryOwnAll('ytr-a', root)).toHaveLength(1)
  })

  it('finds the closest ancestor, itself included', () => {
    document.body.innerHTML =
      '<div class="yt-watch-comment" id="outer"><div class="yt-watch-comment" id="inner"><b id="leaf"></b></div></div>'

    expect(findClosestOwn(document.getElementById('leaf')!, 'yt-watch-comment')?.id).toBe('inner')
    expect(findClosestOwn(document.getElementById('outer')!, 'yt-watch-comment')?.id).toBe('outer')
    expect(findClosestOwn(document.getElementById('leaf')!, 'ytr-missing')).toBeNull()
  })
})

describe('isEditableTarget', () => {
  it.each(['input', 'textarea', 'select'])('accepts <%s>', (tag) => {
    expect(isEditableTarget(document.createElement(tag))).toBe(true)
  })

  it('accepts a content-editable element', () => {
    const element = document.createElement('div')
    Object.defineProperty(element, 'isContentEditable', { value: true })

    expect(isEditableTarget(element)).toBe(true)
  })

  it('rejects other elements, non-elements and null', () => {
    expect(isEditableTarget(document.createElement('div'))).toBe(false)
    expect(isEditableTarget(document)).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
  })
})

describe('isShortcutIgnored', () => {
  const press = (init: KeyboardEventInit, target?: Element) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, ...init })
    ;(target ?? document.body).dispatchEvent(event)
    return event
  }

  it('lets a bare key on a plain element through', () => {
    expect(isShortcutIgnored(press({ key: 'ArrowDown' }))).toBe(false)
  })

  it.each([
    ['ctrl', { ctrlKey: true }],
    ['meta', { metaKey: true }],
    ['alt', { altKey: true }],
    ['shift', { shiftKey: true }],
    ['IME composition', { isComposing: true }],
  ])('ignores a key pressed with %s', (_, init) => {
    expect(isShortcutIgnored(press({ key: 'ArrowDown', ...init }))).toBe(true)
  })

  it('ignores a key typed into an editable field', () => {
    const input = document.createElement('input')
    document.body.appendChild(input)

    expect(isShortcutIgnored(press({ key: 'ArrowDown' }, input))).toBe(true)
  })
})

describe('selector escaping', () => {
  it('escapes the class name and the hook before querying', () => {
    const query = vi
      .spyOn(document, 'querySelector')
      .mockImplementation(() => null)

    queryOwn('ytr-a span' as 'ytr-a')
    queryHook('data-ytr-x] ytd-foo' as 'data-ytr-x')

    expect(query.mock.calls).toEqual([
      ['.ytr-a\\ span'],
      ['[data-ytr-x\\]\\ ytd-foo]'],
    ])
    query.mockRestore()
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
    observer.disconnect()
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
