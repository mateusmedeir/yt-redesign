import { describe, expect, it } from 'vitest'

import { setHook } from '../../src/utils/hooks'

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
