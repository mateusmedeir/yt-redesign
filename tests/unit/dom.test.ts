import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  findClosestOwn,
  isEditableTarget,
  queryOwn,
  queryOwnAll,
} from '../../src/utils/dom'
import {
  findClosestHook,
  queryHook,
  queryHookAll,
  removeHooks,
} from '../../src/utils/hooks'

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

  it('rejects other elements, non-elements and null', () => {
    expect(isEditableTarget(document.createElement('div'))).toBe(false)
    expect(isEditableTarget(document)).toBe(false)
    expect(isEditableTarget(null)).toBe(false)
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

describe('hook helpers', () => {
  it('finds hooked elements', () => {
    document.body.innerHTML =
      '<div data-ytr-x id="one"><p data-ytr-x id="two"></p></div>'

    expect(queryHook('data-ytr-x')?.id).toBe('one')
    expect(queryHookAll('data-ytr-x').map((element) => element.id)).toEqual([
      'one',
      'two',
    ])
    expect(queryHook('data-ytr-none')).toBeNull()
  })

  it('finds the closest hooked ancestor', () => {
    document.body.innerHTML =
      '<div data-ytr-x id="outer"><b id="leaf"></b></div>'

    expect(findClosestHook(document.getElementById('leaf')!, 'data-ytr-x')?.id).toBe('outer')
  })

  it('removeHooks strips every listed hook under the root', () => {
    document.body.innerHTML =
      '<div id="root"><i data-ytr-a data-ytr-b></i><i data-ytr-a></i></div><i data-ytr-a id="outside"></i>'

    removeHooks(document.getElementById('root')!, {
      a: 'data-ytr-a',
      b: 'data-ytr-b',
    })

    expect(queryHookAll('data-ytr-a').map((element) => element.id)).toEqual([
      'outside',
    ])
    expect(queryHookAll('data-ytr-b')).toEqual([])
  })
})
