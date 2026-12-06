// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  maxLength,
  minItems,
  refine,
  required,
  type Schema,
  validateSchema,
} from '../../src/utils/form-validation'

interface Values {
  name: string
  tags: string[]
}

const schema: Schema<Values, { taken: string[] }> = {
  name: [
    required('Name is required'),
    maxLength(5, 'Name is too long'),
    refine((name, { taken }) => !taken.includes(name), 'Name is taken'),
  ],
  tags: [minItems(1, 'Pick a tag')],
}

const validate = (values: Values, taken: string[] = []) =>
  validateSchema(schema, values, { taken })

describe('validateSchema', () => {
  it('is valid without errors when every rule passes', () => {
    expect(validate({ name: 'ok', tags: ['a'] })).toEqual({
      valid: true,
      errors: {},
    })
  })

  it('reports only the first failing rule of each field', () => {
    expect(validate({ name: '   ', tags: [] }).errors).toEqual({
      name: 'Name is required',
      tags: 'Pick a tag',
    })
    expect(validate({ name: 'toolong', tags: ['a'] }).errors).toEqual({
      name: 'Name is too long',
    })
  })

  it('measures required and maxLength on the trimmed value', () => {
    expect(validate({ name: '  abc  ', tags: ['a'] }).valid).toBe(true)
    expect(validate({ name: ' 123456 ', tags: ['a'] }).errors.name).toBe(
      'Name is too long',
    )
  })

  it('counts characters by code point, not UTF-16 unit', () => {
    expect(validate({ name: '😀😀😀😀😀', tags: ['a'] }).valid).toBe(true)
    expect(validate({ name: '😀😀😀😀😀😀', tags: ['a'] }).errors.name).toBe(
      'Name is too long',
    )
  })

  it('passes the live context to refine on every call', () => {
    const values = { name: 'abc', tags: ['a'] }

    expect(validate(values).valid).toBe(true)
    expect(validate(values, ['abc']).errors).toEqual({ name: 'Name is taken' })
  })

  it('skips fields without rules', () => {
    expect(
      validateSchema<Values, null>({ tags: [minItems(1, 'Pick')] }, { name: '', tags: ['a'] }, null)
        .valid,
    ).toBe(true)
  })
})
