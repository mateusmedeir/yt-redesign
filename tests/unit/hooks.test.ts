import { describe, expect, it } from 'vitest'

import {
  queryHook,
  queryHookAll,
  removeHooks,
  setHook,
} from '../../src/utils/hooks'

describe('setHook', () => {
  it('sets an empty hook and leaves an existing one in place', () => {
    const element = document.createElement('div')

    setHook(element, 'data-ytr-test')
    const attribute = element.getAttributeNode('data-ytr-test')
    setHook(element, 'data-ytr-test')

    expect(element.getAttribute('data-ytr-test')).toBe('')
    expect(element.getAttributeNode('data-ytr-test')).toBe(attribute)
  })

  it('updates the value when it differs', () => {
    const element = document.createElement('div')

    setHook(element, 'data-ytr-test', 'a')
    setHook(element, 'data-ytr-test', 'b')

    expect(element.getAttribute('data-ytr-test')).toBe('b')
  })

  it('ignores a missing element', () => {
    expect(() => setHook(null, 'data-ytr-test')).not.toThrow()
  })
})

describe('queryHook and queryHookAll', () => {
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
})

describe('removeHooks', () => {
  it('strips every listed hook under the root and leaves other attributes', () => {
    document.body.innerHTML =
      '<div id="root"><i id="inside" data-ytr-a data-ytr-b data-keep></i><i data-ytr-a></i></div><i data-ytr-a id="outside"></i>'

    removeHooks(document.getElementById('root')!, {
      a: 'data-ytr-a',
      b: 'data-ytr-b',
    })

    expect(queryHookAll('data-ytr-a').map((element) => element.id)).toEqual([
      'outside',
    ])
    expect(queryHookAll('data-ytr-b')).toEqual([])
    expect(document.getElementById('inside')!.getAttributeNames()).toEqual([
      'id',
      'data-keep',
    ])
  })
})
