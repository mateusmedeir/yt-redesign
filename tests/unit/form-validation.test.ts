// @vitest-environment node
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'

import {
  getFormFieldNames,
  required,
  safeParseForm,
} from '../../src/utils/form-validation'

const schema = v.object({
  name: v.pipe(
    v.string(),
    required('Name is required'),
    v.maxLength(5, 'Name is too long'),
  ),
  tags: v.pipe(v.array(v.string()), v.minLength(1, 'Pick a tag')),
})

describe('required', () => {
  const parse = (input: unknown) =>
    safeParseForm(v.object({ name: v.pipe(v.string(), required('Required')) }), {
      name: input,
    })

  it('rejects empty and whitespace-only text, keeping the value as typed', () => {
    expect(parse('')).toEqual({ success: false, errors: { name: 'Required' } })
    expect(parse('   ')).toEqual({ success: false, errors: { name: 'Required' } })
    expect(parse(' a ')).toEqual({ success: true, data: { name: ' a ' } })
  })
})

describe('getFormFieldNames', () => {
  it('lists the fields in declaration order', () => {
    expect(getFormFieldNames(schema)).toEqual(['name', 'tags'])
  })

  it('rejects a schema with object-level checks, which have no field to show them on', () => {
    const piped = v.pipe(
      v.object({ a: v.string(), b: v.string() }),
      v.check((data) => data.a !== data.b, 'Must differ'),
    )

    // @ts-expect-error object-level checks are not form schemas
    safeParseForm(piped, { a: 'x', b: 'x' })
  })
})

describe('safeParseForm', () => {
  it('returns the typed data when every field passes', () => {
    const result = safeParseForm(schema, { name: 'Ann', tags: ['a'] })

    expect(result).toEqual({ success: true, data: { name: 'Ann', tags: ['a'] } })
    if (result.success) {
      const name: string = result.data.name
      const tags: string[] = result.data.tags
      expect([name, tags]).toEqual(['Ann', ['a']])
    }
  })

  it('reports only the first failing step of each field and still checks the others', () => {
    expect(safeParseForm(schema, { name: '   ', tags: [] })).toEqual({
      success: false,
      errors: { name: 'Name is required', tags: 'Pick a tag' },
    })
    expect(safeParseForm(schema, { name: 'toolong', tags: ['a'] })).toEqual({
      success: false,
      errors: { name: 'Name is too long' },
    })
  })

  it('fails the field on a wrong type or a missing value', () => {
    const result = safeParseForm(schema, { name: 4 })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(Object.keys(result.errors)).toEqual(['name', 'tags'])
    }
  })

  it('rejects a non-object input without field errors', () => {
    expect(safeParseForm(schema, null)).toEqual({ success: false, errors: {} })
    expect(safeParseForm(schema, 'text')).toEqual({
      success: false,
      errors: {},
    })
  })

  it('skips later steps of a field after the first failure', () => {
    const calls: string[] = []
    const guarded = v.object({
      name: v.pipe(
        v.string(),
        v.check(() => (calls.push('first'), false), 'First'),
        v.check(() => (calls.push('second'), true), 'Second'),
      ),
    })

    expect(safeParseForm(guarded, { name: 'x' })).toEqual({
      success: false,
      errors: { name: 'First' },
    })
    expect(calls).toEqual(['first'])
  })

  it('does not run a transform after a failed check and hands over the transformed output', () => {
    let transforms = 0
    const piped = v.object({
      tags: v.pipe(
        v.array(v.string()),
        v.check((tags) => tags.length > 0, 'Pick a tag'),
        v.transform((tags) => (transforms++, { count: tags.length })),
        v.check((resolved) => resolved.count < 3, 'Too many'),
      ),
    })

    expect(safeParseForm(piped, { tags: [] })).toEqual({
      success: false,
      errors: { tags: 'Pick a tag' },
    })
    expect(transforms).toBe(0)
    expect(safeParseForm(piped, { tags: ['a', 'b', 'c'] })).toEqual({
      success: false,
      errors: { tags: 'Too many' },
    })
    expect(safeParseForm(piped, { tags: ['a'] })).toEqual({
      success: true,
      data: { tags: { count: 1 } },
    })
  })

  it('reads the live state in a check on every parse', () => {
    let taken = false
    const live = v.object({
      name: v.pipe(
        v.string(),
        v.check(() => !taken, 'Taken'),
      ),
    })

    expect(safeParseForm(live, { name: 'a' }).success).toBe(true)
    taken = true
    expect(safeParseForm(live, { name: 'a' }).success).toBe(false)
  })

  it('keeps the first message when two issues hit the same field', () => {
    const result = safeParseForm(schema, { name: 'Ann', tags: ['x', 3, 4] })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.errors.tags).toContain('received 3')
      expect(result.errors.tags).not.toContain('received 4')
    }
  })

  it('reports a field named like an Object.prototype member', () => {
    const odd = v.object({ toString: v.pipe(v.string(), required('Required')) })

    expect(safeParseForm(odd, { toString: '' })).toEqual({
      success: false,
      errors: { toString: 'Required' },
    })
  })
})
