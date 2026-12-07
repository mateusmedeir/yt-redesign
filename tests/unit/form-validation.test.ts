// @vitest-environment node
import { describe, expect, it } from 'vitest'

import * as v from '../../src/utils/form-validation'

const tagged = v.object({
  name: v.string().required('Name is required').max(5, 'Name is too long'),
  tags: v.array(v.string()).min(1, 'Pick a tag'),
})

type Tagged = v.Infer<typeof tagged>

describe('string', () => {
  const parse = (schema: v.StringSchema, input: unknown) =>
    schema.safeParse(input)

  it('accepts a string and rejects any other type with its message', () => {
    expect(parse(v.string(), 'abc')).toEqual({ success: true, data: 'abc' })
    expect(parse(v.string(), 4)).toEqual({
      success: false,
      error: 'Expected a string',
    })
    expect(parse(v.string('Text only'), undefined)).toEqual({
      success: false,
      error: 'Text only',
    })
  })

  it('requires at least one character that is not whitespace, keeping the value as typed', () => {
    const schema = v.string().required('Required')

    expect(parse(schema, '   ')).toEqual({ success: false, error: 'Required' })
    expect(parse(schema, '')).toEqual({ success: false, error: 'Required' })
    expect(parse(schema, ' a ')).toEqual({ success: true, data: ' a ' })
  })

  it('trims only when asked to, before the steps that follow', () => {
    expect(v.string().trim().safeParse('  a  ')).toEqual({
      success: true,
      data: 'a',
    })
    expect(
      v.string().trim().max(1, 'Too long').safeParse(' a '),
    ).toEqual({ success: true, data: 'a' })
    expect(v.string().max(1, 'Too long').safeParse(' a ')).toEqual({
      success: false,
      error: 'Too long',
    })
  })

  it('counts length by code point, not UTF-16 unit', () => {
    const schema = v.string().max(5, 'Too long').min(2, 'Too short')

    expect(parse(schema, '😀😀😀😀😀').success).toBe(true)
    expect(parse(schema, '😀😀😀😀😀😀')).toEqual({
      success: false,
      error: 'Too long',
    })
    expect(parse(schema, '😀')).toEqual({ success: false, error: 'Too short' })
  })

  it('stops at the first failing step', () => {
    const schema = v
      .string()
      .required('Required')
      .refine((value) => value.length < 3, 'Short only')
      .refine(() => false, 'Never')

    expect(parse(schema, '')).toEqual({ success: false, error: 'Required' })
    expect(parse(schema, 'abcd')).toEqual({
      success: false,
      error: 'Short only',
    })
    expect(parse(schema, 'ab')).toEqual({ success: false, error: 'Never' })
  })

  it('does not change the schema it chains from', () => {
    const base = v.string()
    const strict = base.required('Required')

    expect(base.safeParse('').success).toBe(true)
    expect(strict.safeParse('').success).toBe(false)
  })

  it('refines the transformed value and keeps the type guard in front', () => {
    const schema = v
      .string()
      .transform((value) => value.length)
      .refine((length) => length >= 3, 'Short')

    expect(schema.safeParse('ab')).toEqual({ success: false, error: 'Short' })
    expect(schema.safeParse('abc')).toEqual({ success: true, data: 3 })
    expect(schema.safeParse(1)).toEqual({
      success: false,
      error: 'Expected a string',
    })
  })

  it('transforms the value for the steps and the output', () => {
    const schema = v.string().transform((value) => value.length)

    expect(schema.safeParse('abcd')).toEqual({ success: true, data: 4 })
    expect(schema.safeParse(1)).toEqual({
      success: false,
      error: 'Expected a string',
    })
  })
})

describe('array', () => {
  it('rejects anything but an array and any item of the wrong type', () => {
    const schema = v.array(v.string(), 'List expected')

    expect(schema.safeParse('a')).toEqual({
      success: false,
      error: 'List expected',
    })
    expect(schema.safeParse(['a', 1])).toEqual({
      success: false,
      error: 'Expected a string',
    })
    expect(schema.safeParse(['a', 'b'])).toEqual({
      success: true,
      data: ['a', 'b'],
    })
  })

  it('checks the number of items and a custom predicate in order', () => {
    const schema = v
      .array(v.string())
      .min(1, 'Pick one')
      .max(2, 'Pick two at most')
      .refine((items) => !items.includes('x'), 'No x')

    expect(schema.safeParse([])).toEqual({ success: false, error: 'Pick one' })
    expect(schema.safeParse(['a', 'b', 'c'])).toEqual({
      success: false,
      error: 'Pick two at most',
    })
    expect(schema.safeParse(['x'])).toEqual({ success: false, error: 'No x' })
    expect(schema.safeParse(['a']).success).toBe(true)
  })

  it('does not change the schema it chains from', () => {
    const base = v.array(v.string())
    base.min(1, 'Pick one')

    expect(base.safeParse([]).success).toBe(true)
  })

  it('transforms the items it parsed', () => {
    const schema = v.array(v.string()).transform((items) => items.length)

    expect(schema.safeParse(['a', 'b'])).toEqual({ success: true, data: 2 })
  })
})

describe('object', () => {
  it('lists its fields in declaration order', () => {
    expect(tagged.fields).toEqual(['name', 'tags'])
  })

  it('returns the typed data when every field passes', () => {
    const result = tagged.safeParse({ name: 'ok', tags: ['a'] })

    expect(result).toEqual({
      success: true,
      data: { name: 'ok', tags: ['a'] },
    })
  })

  it('reports only the first failing step of each field', () => {
    expect(tagged.safeParse({ name: '   ', tags: [] })).toEqual({
      success: false,
      errors: { name: 'Name is required', tags: 'Pick a tag' },
    })
    expect(tagged.safeParse({ name: 'toolong', tags: ['a'] })).toEqual({
      success: false,
      errors: { name: 'Name is too long' },
    })
  })

  it('treats a missing field and a non-object input as a failed field', () => {
    expect(tagged.safeParse({ tags: ['a'] })).toEqual({
      success: false,
      errors: { name: 'Expected a string' },
    })
    expect(tagged.safeParse(null)).toEqual({
      success: false,
      errors: { name: 'Expected a string', tags: 'Expected a list' },
    })
  })

  it('rejects a non-object input even when the shape is empty', () => {
    const empty = v.object({})

    expect(empty.safeParse(null)).toEqual({ success: false, errors: {} })
    expect(empty.safeParse('text')).toEqual({ success: false, errors: {} })
    expect(empty.safeParse({})).toEqual({ success: true, data: {} })
  })

  it('keeps the shape it was given, even if the caller mutates it later', () => {
    const shape: Record<string, v.StringSchema> = { name: v.string() }
    const schema = v.object(shape)

    shape.name = v.string().required('Required')
    shape.extra = v.string()

    expect(schema.fields).toEqual(['name'])
    expect(schema.safeParse({ name: '' }).success).toBe(true)
  })

  it('ignores fields the schema does not declare', () => {
    const result = tagged.safeParse({ name: 'ok', tags: ['a'], extra: 1 })

    expect(result).toEqual({
      success: true,
      data: { name: 'ok', tags: ['a'] },
    })
  })

  it('runs object refinements only after every field passed, on the field of their path', () => {
    let calls = 0
    const schema = tagged.refine(
      (data) => {
        calls++
        return data.name !== data.tags[0]
      },
      { path: 'tags', message: 'Tag equals name' },
    )

    expect(schema.safeParse({ name: '', tags: [] }).success).toBe(false)
    expect(calls).toBe(0)
    expect(schema.safeParse({ name: 'a', tags: ['a'] })).toEqual({
      success: false,
      errors: { tags: 'Tag equals name' },
    })
    expect(schema.safeParse({ name: 'a', tags: ['b'] }).success).toBe(true)
  })

  it('keeps the first message when two refinements share a path', () => {
    const schema = tagged
      .refine(() => false, { path: 'name', message: 'First' })
      .refine(() => false, { path: 'name', message: 'Second' })

    expect(schema.safeParse({ name: 'a', tags: ['b'] })).toEqual({
      success: false,
      errors: { name: 'First' },
    })
  })

  it('does not change the schema it refines', () => {
    tagged.refine(() => false, { path: 'name', message: 'Never' })

    expect(tagged.safeParse({ name: 'a', tags: ['b'] }).success).toBe(true)
  })

  it('reads the live state in a refinement on every parse', () => {
    const taken = new Set<string>()
    const schema = tagged.refine((data) => !taken.has(data.name), {
      path: 'name',
      message: 'Taken',
    })
    const input = { name: 'abc', tags: ['a'] }

    expect(schema.safeParse(input).success).toBe(true)
    taken.add('abc')
    expect(schema.safeParse(input).success).toBe(false)
  })

  it('outputs the type its fields transform to', () => {
    const schema = v.object({
      count: v.array(v.string()).transform((items) => items.length),
    })
    const result = schema.safeParse({ count: ['a', 'b'] })

    if (result.success) {
      const count: number = result.data.count
      expect(count).toBe(2)
    } else {
      expect.unreachable()
    }
  })
})

export const rejectedByTheTypeChecker = () => {
  const output: Tagged = { name: 'a', tags: ['b'] }
  // @ts-expect-error trim is a string step
  v.array(v.string()).trim()
  // @ts-expect-error required is a string step
  v.array(v.string()).required('Required')
  // @ts-expect-error the path must be a field of the output
  tagged.refine(() => true, { path: 'missing', message: 'Nope' })
  const counted = v.string().transform((value) => value.length).safeParse('a')
  // @ts-expect-error the output of a transformed field is its new type
  const wrong: string = counted.success ? counted.data : ''
  // @ts-expect-error tags is a list, not a string
  const tags: string = output.tags
  return [wrong, tags]
}
