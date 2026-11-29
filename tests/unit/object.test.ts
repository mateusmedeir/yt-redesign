// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { entriesWhere, isPlainObject } from '../../src/utils/object'

describe('isPlainObject', () => {
  it.each([[{}], [{ a: 1 }], [Object.create(null)]])(
    'accepts %o',
    (value) => {
      expect(isPlainObject(value)).toBe(true)
    },
  )

  it.each([[null], [undefined], ['x'], [0], [true], [[]], [() => {}]])(
    'rejects %o',
    (value) => {
      expect(isPlainObject(value)).toBe(false)
    },
  )
})

describe('entriesWhere', () => {
  const isNumber = (value: unknown): value is number =>
    typeof value === 'number'

  it('keeps only the entries whose value passes the guard, without mutating the input', () => {
    const record = { a: 1, b: 'two', c: 3, d: null }

    expect(entriesWhere(record, isNumber)).toEqual({ a: 1, c: 3 })
    expect(record).toEqual({ a: 1, b: 'two', c: 3, d: null })
  })

  it('returns an empty record for an empty input', () => {
    expect(entriesWhere({}, isNumber)).toEqual({})
  })
})
