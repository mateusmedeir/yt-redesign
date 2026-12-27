import { describe, expect, it } from 'vitest'

import {
  queryHook,
  queryHookAll,
  removeHook,
  removeHooksWithin,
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

describe('removeHook', () => {
  it('removes the hook from the element and leaves other attributes', () => {
    const element = document.createElement('div')
    element.setAttribute('data-ytr-a', 'value')
    element.setAttribute('data-keep', '')

    removeHook(element, 'data-ytr-a')

    expect(element.getAttributeNames()).toEqual(['data-keep'])
  })

  it('does nothing for a null element or a hook that is not set', () => {
    const element = document.createElement('div')

    expect(() => removeHook(null, 'data-ytr-a')).not.toThrow()
    expect(() => removeHook(element, 'data-ytr-a')).not.toThrow()
    expect(element.getAttributeNames()).toEqual([])
  })
})

describe('removeHooksWithin', () => {
  it('strips every listed hook under the root and leaves other attributes', () => {
    document.body.innerHTML =
      '<div id="root"><i id="inside" data-ytr-a data-ytr-b data-keep></i><i data-ytr-a></i></div><i data-ytr-a id="outside"></i>'

    removeHooksWithin(document.getElementById('root')!, {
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
